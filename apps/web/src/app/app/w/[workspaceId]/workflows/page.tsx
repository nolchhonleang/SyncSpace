'use client';

import { FormEvent, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { workflowsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';

type Workflow = {
  id: string;
  name: string;
  enabled: boolean;
  triggerType: string;
  description?: string | null;
};

export default function WorkflowsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const qc = useQueryClient();
  const [name, setName] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['workflows', workspaceId],
    queryFn: async () => {
      const res = (await workflowsApi.list(workspaceId)) as Workflow[] | { items: Workflow[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const create = useMutation({
    mutationFn: () =>
      workflowsApi.create({
        workspaceId,
        name: name || 'Notify on task complete',
        enabled: true,
        triggerType: 'TASK_COMPLETED',
        conditions: {},
        actions: [{ type: 'NOTIFY_ROLE', config: { role: 'MANAGER' } }],
      }),
    onSuccess: () => {
      setName('');
      void qc.invalidateQueries({ queryKey: ['workflows', workspaceId] });
    },
  });

  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      workflowsApi.update(id, { enabled }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['workflows', workspaceId] }),
  });

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Workflows</h1>
        <p className="page-subtitle">Automate notifications and status updates.</p>
      </div>

      <form onSubmit={onCreate} className="flex gap-2">
        <input
          className="input"
          placeholder="Workflow name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={create.isPending}>
          Create
        </button>
      </form>

      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState title="No workflows" description="Create an automation to get started." />
      ) : (
        <div className="space-y-3">
          {data.map((wf) => (
            <div key={wf.id} className="card-panel flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">{wf.name}</p>
                <p className="text-xs text-ink-muted">Trigger: {wf.triggerType}</p>
              </div>
              <button
                type="button"
                className={wf.enabled ? 'btn-secondary' : 'btn-primary'}
                onClick={() => toggle.mutate({ id: wf.id, enabled: !wf.enabled })}
              >
                {wf.enabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
