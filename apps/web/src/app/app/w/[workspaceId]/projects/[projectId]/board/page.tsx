'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { projectsApi, tasksApi } from '@/lib/api/endpoints';
import { KanbanBoard } from '@/components/kanban/board';
import { Spinner } from '@/components/ui/spinner';

export default function BoardPage() {
  const { workspaceId, projectId } = useParams<{ workspaceId: string; projectId: string }>();
  const qc = useQueryClient();

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId) as Promise<{ name: string }>,
  });

  const boardQuery = useQuery({
    queryKey: ['board', projectId],
    queryFn: () => tasksApi.board(projectId),
  });

  if (boardQuery.isLoading || projectQuery.isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (boardQuery.error || !boardQuery.data) {
    return <p className="text-danger">Failed to load board.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
            <Link href={`/app/w/${workspaceId}/projects/${projectId}`} className="hover:text-brand-700">
              {projectQuery.data?.name ?? 'Project'}
            </Link>
          </p>
          <h1 className="page-title">Kanban board</h1>
        </div>
      </div>
      <KanbanBoard
        projectId={projectId}
        workspaceId={workspaceId}
        initial={boardQuery.data}
        onChanged={() => void qc.invalidateQueries({ queryKey: ['board', projectId] })}
      />
    </div>
  );
}
