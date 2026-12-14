'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { orgsApi, workspacesApi } from '@/lib/api/endpoints';
import { useState } from 'react';

export default function AppIndexPage() {
  const router = useRouter();
  const ensureWorkspace = useWorkspaceStore((s) => s.ensureWorkspace);
  const loadWorkspaces = useWorkspaceStore((s) => s.loadWorkspaces);
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const id = await ensureWorkspace();
      if (id) router.replace(`/app/w/${id}`);
    })();
  }, [ensureWorkspace, router]);

  const createDemoWorkspace = async () => {
    setCreating(true);
    setError(null);
    try {
      const orgs = (await orgsApi.list()) as Array<{ id: string }> | { items: Array<{ id: string }> };
      const list = Array.isArray(orgs) ? orgs : orgs.items ?? [];
      let orgId = list[0]?.id;
      if (!orgId) {
        const created = (await orgsApi.create({ name: 'My Organization' })) as { id: string };
        orgId = created.id;
      }
      const ws = (await workspacesApi.create({
        organizationId: orgId,
        name: 'Primary',
        description: 'Default workspace',
      })) as { id: string };
      await loadWorkspaces();
      router.replace(`/app/w/${ws.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create workspace');
    } finally {
      setCreating(false);
    }
  };

  if (workspaces.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <EmptyState
          title="No workspaces yet"
          description="Create a workspace to open your SyncSpace dashboard."
          action={
            <button type="button" className="btn-primary" onClick={() => void createDemoWorkspace()} disabled={creating}>
              {creating ? 'Creating…' : 'Create workspace'}
            </button>
          }
        />
        {error ? <p className="mt-4 text-center text-sm text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="h-6 w-6" />
    </div>
  );
}
