'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { workspacesApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { flushQueue, listQueued } from '@/lib/offline/queue';
import { useUiStore } from '@/stores/ui-store';

export default function WorkspaceSettingsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const qc = useQueryClient();
  const setPending = useUiStore((s) => s.setPendingSyncCount);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: () =>
      workspacesApi.get(workspaceId) as Promise<{
        name: string;
        description?: string | null;
        visibility?: string;
      }>,
  });

  useEffect(() => {
    if (data) {
      setName(data.name);
      setDescription(data.description ?? '');
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () => workspacesApi.update(workspaceId, { name, description }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['workspace', workspaceId] }),
  });

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  const onFlush = async () => {
    setSyncMsg(null);
    try {
      const result = await flushQueue(workspaceId);
      const remaining = await listQueued(workspaceId);
      setPending(remaining.length);
      setSyncMsg(`Pushed ${result.pushed} queued operation(s).`);
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'Sync failed');
    }
  };

  if (isLoading) return <Spinner className="mt-8" />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="page-title">Workspace settings</h1>
        <p className="page-subtitle">Name, description, and offline sync controls.</p>
      </div>

      <form onSubmit={onSave} className="card-panel space-y-4 p-5">
        <div>
          <label className="label" htmlFor="ws-name">
            Name
          </label>
          <input
            id="ws-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="ws-desc">
            Description
          </label>
          <textarea
            id="ws-desc"
            className="input min-h-24"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={save.isPending}>
          Save changes
        </button>
      </form>

      <section className="card-panel space-y-3 p-5">
        <h2 className="font-semibold">Offline sync queue</h2>
        <p className="text-sm text-ink-muted">
          Task updates made while offline are stored in IndexedDB and sent to /sync/push.
        </p>
        <button type="button" className="btn-secondary" onClick={() => void onFlush()}>
          Flush queue now
        </button>
        {syncMsg ? <p className="text-sm text-ink-muted">{syncMsg}</p> : null}
      </section>
    </div>
  );
}
