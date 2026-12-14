'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { documentsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { useToastStore } from '@/stores/toast-store';
import { ApiError } from '@/lib/api/client';
import { formatRelative } from '@/lib/utils';

type Doc = { id: string; title: string; updatedAt: string };

export default function DocumentsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToastStore();
  const [title, setTitle] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['documents', workspaceId],
    queryFn: async () => {
      const res = (await documentsApi.list(workspaceId)) as Doc[] | { items: Doc[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const create = useMutation({
    mutationFn: () => documentsApi.create({ workspaceId, title: title.trim() || 'Untitled document' }),
    onSuccess: (doc) => {
      void qc.invalidateQueries({ queryKey: ['documents', workspaceId] });
      const created = doc as { id: string };
      toast.success('Document created');
      router.push(`/app/w/${workspaceId}/documents/${created.id}`);
    },
    onError: (err) => {
      toast.error(
        'Could not create document',
        err instanceof ApiError ? err.message : 'Please try again',
      );
    },
  });

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Documents"
        description="Collaborative pages powered by Yjs."
      />

      <form onSubmit={onCreate} className="flex flex-col gap-2 sm:flex-row" aria-label="Create document">
        <input
          className="input min-w-0 flex-1"
          placeholder="Document title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Document title"
        />
        <button type="submit" className="btn-primary shrink-0" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'New document'}
        </button>
      </form>
      {create.isError ? (
        <p className="text-sm text-danger" role="alert">
          {(create.error as Error)?.message || 'Could not create document'}
        </p>
      ) : null}

      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState
          title="No documents yet"
          description="Create a shared page so your team can write together in realtime."
          icon={<FileText className="h-5 w-5" aria-hidden />}
          action={
            <button
              type="button"
              className="btn-primary"
              disabled={create.isPending}
              onClick={() => create.mutate()}
            >
              Create untitled document
            </button>
          }
        />
      ) : (
        <div className="card-panel divide-y divide-line">
          {data.map((doc) => (
            <Link
              key={doc.id}
              href={`/app/w/${workspaceId}/documents/${doc.id}`}
              className="flex items-center justify-between px-4 py-3 hover:bg-surface-muted/50"
            >
              <span className="font-medium">{doc.title}</span>
              <span className="text-xs text-ink-subtle">{formatRelative(doc.updatedAt)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
