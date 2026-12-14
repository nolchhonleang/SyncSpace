'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { projectsApi, tasksApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { statusLabel } from '@/lib/utils';

export default function ProjectDetailPage() {
  const { workspaceId, projectId } = useParams<{ workspaceId: string; projectId: string }>();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId) as Promise<{
      id: string;
      name: string;
      description?: string | null;
      progress?: number;
      color?: string;
    }>,
  });

  const tasksQuery = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: async () => {
      const res = (await tasksApi.list(projectId)) as
        | Array<{ id: string; title: string; status: string; priority: string }>
        | { items: Array<{ id: string; title: string; status: string; priority: string }> };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const createTask = useMutation({
    mutationFn: () => tasksApi.create({ projectId, title, status: 'TODO', priority: 'MEDIUM' }),
    onSuccess: () => {
      setTitle('');
      void qc.invalidateQueries({ queryKey: ['tasks', projectId] });
    },
  });

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createTask.mutate();
  };

  if (projectQuery.isLoading) return <Spinner className="mt-8" />;
  const project = projectQuery.data;
  if (!project) return <p className="text-danger">Project not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{project.name}</h1>
          <p className="page-subtitle">{project.description || 'Project overview'}</p>
        </div>
        <Link
          href={`/app/w/${workspaceId}/projects/${projectId}/board`}
          className="btn-primary"
        >
          Open board
        </Link>
      </div>

      <form onSubmit={onCreate} className="flex gap-2">
        <input
          className="input"
          placeholder="Add a task…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit" className="btn-secondary" disabled={createTask.isPending}>
          Add
        </button>
      </form>

      <div className="card-panel divide-y divide-line">
        {tasksQuery.isLoading ? (
          <div className="p-4">
            <Spinner />
          </div>
        ) : (
          (tasksQuery.data ?? []).map((t) => (
            <Link
              key={t.id}
              href={`/app/w/${workspaceId}/tasks/${t.id}?projectId=${projectId}`}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-muted/50"
            >
              <span className="font-medium">{t.title}</span>
              <span className="text-xs text-ink-muted">
                {statusLabel(t.status)} · {t.priority}
              </span>
            </Link>
          ))
        )}
        {!tasksQuery.isLoading && !tasksQuery.data?.length ? (
          <p className="p-4 text-sm text-ink-muted">No tasks yet.</p>
        ) : null}
      </div>
    </div>
  );
}
