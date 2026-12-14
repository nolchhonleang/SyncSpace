'use client';

import Link from 'next/link';
import { FormEvent, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban } from 'lucide-react';
import { projectsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { RangeProgress } from '@/components/charts/range-progress';
import { useToastStore } from '@/stores/toast-store';
import { ApiError } from '@/lib/api/client';

type Project = {
  id: string;
  name: string;
  description?: string | null;
  color?: string;
  progress?: number;
};

export default function ProjectsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const qc = useQueryClient();
  const toast = useToastStore();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['projects', workspaceId],
    queryFn: async () => {
      const res = (await projectsApi.list(workspaceId)) as Project[] | { items: Project[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const create = useMutation({
    mutationFn: () =>
      projectsApi.create({
        workspaceId,
        name: name.trim(),
        description: description.trim() || undefined,
        color: '#0F766E',
      }),
    onSuccess: (created) => {
      setName('');
      setDescription('');
      setCreateError(null);
      void qc.invalidateQueries({ queryKey: ['projects', workspaceId] });
      void qc.invalidateQueries({ queryKey: ['analytics', 'dashboard', workspaceId] });
      const project = created as { name?: string };
      toast.success('Project created', project.name ?? name.trim());
    },
    onError: (err) => {
      const message =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Could not create project';
      setCreateError(message);
      toast.error('Could not create project', message);
    },
  });

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setCreateError('Project name is required');
      nameRef.current?.focus();
      return;
    }
    create.mutate();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Projects"
        description="Organize delivery work across your workspace."
      />

      <form
        onSubmit={onCreate}
        className="card-panel grid gap-3 p-4 md:grid-cols-[1fr_1fr_auto]"
        aria-label="Create project"
      >
        <input
          ref={nameRef}
          className="input"
          placeholder="Project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Project name"
          aria-invalid={!!createError && !name.trim()}
        />
        <input
          className="input"
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-label="Project description"
        />
        <button type="submit" className="btn-primary" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'New project'}
        </button>
        {createError ? (
          <p className="text-sm text-danger md:col-span-3" role="alert">
            {createError}
          </p>
        ) : null}
      </form>

      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState
          title="No projects yet"
          description="Create your first project to open a board, assign tasks, and track progress."
          icon={<FolderKanban className="h-5 w-5" aria-hidden />}
          action={
            <button
              type="button"
              className="btn-primary"
              onClick={() => nameRef.current?.focus()}
            >
              Start with a project name
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <Link
              key={p.id}
              href={`/app/w/${workspaceId}/projects/${p.id}`}
              className="card-panel block p-5 transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: p.color || '#0F766E' }}
                  aria-hidden
                />
                <h2 className="font-semibold text-ink">{p.name}</h2>
              </div>
              {p.description ? (
                <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{p.description}</p>
              ) : null}
              <div className="mt-4">
                <RangeProgress value={p.progress ?? 0} color={p.color || '#14b8a6'} label="Progress" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
