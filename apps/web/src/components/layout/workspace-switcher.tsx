'use client';

import { useRouter } from 'next/navigation';
import { ChevronsUpDown } from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspace-store';

export function WorkspaceSwitcher() {
  const router = useRouter();
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const currentId = useWorkspaceStore((s) => s.currentWorkspaceId);
  const setCurrent = useWorkspaceStore((s) => s.setCurrentWorkspace);
  const current = workspaces.find((w) => w.id === currentId);

  return (
    <div className="relative">
      <label className="sr-only" htmlFor="workspace-switcher">
        Workspace
      </label>
      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-subtle">
        <ChevronsUpDown className="h-4 w-4" />
      </div>
      <select
        id="workspace-switcher"
        className="input appearance-none pr-8 text-sm font-medium"
        value={currentId ?? ''}
        onChange={(e) => {
          const id = e.target.value;
          setCurrent(id);
          router.push(`/app/w/${id}`);
        }}
      >
        {!current ? <option value="">Select workspace</option> : null}
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
    </div>
  );
}
