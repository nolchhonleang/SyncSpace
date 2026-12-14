'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { searchApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';

type SearchHit = {
  id: string;
  type: string;
  title?: string;
  name?: string;
  fileName?: string;
  displayName?: string;
  snippet?: string;
  projectId?: string;
};

type SearchResponse = {
  query?: string;
  results?: {
    projects?: Array<{ id: string; name: string }>;
    tasks?: Array<{ id: string; title: string; projectId?: string }>;
    documents?: Array<{ id: string; title: string }>;
    messages?: Array<{ id: string; body?: string; content?: string }>;
    members?: Array<{ id: string; displayName?: string; email?: string }>;
    files?: Array<{ id: string; fileName: string }>;
  };
  items?: SearchHit[];
};

function flattenSearch(res: SearchResponse | SearchHit[]): SearchHit[] {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.items)) return res.items;

  const groups = res.results;
  if (!groups) return [];

  const hits: SearchHit[] = [];
  for (const project of groups.projects ?? []) {
    hits.push({ id: project.id, type: 'project', name: project.name });
  }
  for (const task of groups.tasks ?? []) {
    hits.push({
      id: task.id,
      type: 'task',
      title: task.title,
      projectId: task.projectId,
    });
  }
  for (const doc of groups.documents ?? []) {
    hits.push({ id: doc.id, type: 'document', title: doc.title });
  }
  for (const message of groups.messages ?? []) {
    hits.push({
      id: message.id,
      type: 'message',
      snippet: message.body ?? message.content,
    });
  }
  for (const member of groups.members ?? []) {
    hits.push({
      id: member.id,
      type: 'member',
      displayName: member.displayName,
      name: member.email,
    });
  }
  for (const file of groups.files ?? []) {
    hits.push({ id: file.id, type: 'file', fileName: file.fileName });
  }
  return hits;
}

export default function SearchPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [q, setQ] = useState('');
  const [submitted, setSubmitted] = useState('');

  const { data, isFetching, isError } = useQuery({
    queryKey: ['search', workspaceId, submitted],
    queryFn: async () => {
      const res = (await searchApi.search(workspaceId, submitted)) as SearchResponse | SearchHit[];
      return flattenSearch(res);
    },
    enabled: submitted.length > 0,
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(q.trim());
  };

  const hrefFor = (hit: SearchHit) => {
    switch (hit.type) {
      case 'task':
        return `/app/w/${workspaceId}/tasks/${hit.id}`;
      case 'project':
        return `/app/w/${workspaceId}/projects/${hit.id}`;
      case 'document':
        return `/app/w/${workspaceId}/documents/${hit.id}`;
      case 'file':
        return `/app/w/${workspaceId}/files`;
      case 'member':
        return `/app/w/${workspaceId}/members`;
      case 'message':
        return `/app/w/${workspaceId}/messages`;
      default:
        return `/app/w/${workspaceId}`;
    }
  };

  const labelFor = (hit: SearchHit) =>
    hit.title ?? hit.name ?? hit.fileName ?? hit.displayName ?? hit.snippet ?? hit.id;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Search</h1>
        <p className="page-subtitle">Find tasks, projects, documents, and more.</p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          className="input min-w-0 flex-1"
          placeholder="Search workspace…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search workspace"
        />
        <button type="submit" className="btn-primary shrink-0" disabled={isFetching}>
          {isFetching ? 'Searching…' : 'Search'}
        </button>
      </form>

      {!submitted ? (
        <EmptyState title="Start typing" description="Search across your workspace entities." />
      ) : isFetching ? (
        <Spinner />
      ) : isError ? (
        <p className="text-danger" role="alert">
          Search failed.
        </p>
      ) : !data?.length ? (
        <EmptyState title="No results" description={`Nothing matched “${submitted}”.`} />
      ) : (
        <div className="card-panel divide-y divide-line">
          {data.map((hit) => (
            <Link
              key={`${hit.type}-${hit.id}`}
              href={hrefFor(hit)}
              className="block px-4 py-3 hover:bg-surface-muted/50"
            >
              <p className="text-xs uppercase tracking-wide text-ink-subtle">{hit.type}</p>
              <p className="font-medium">{labelFor(hit)}</p>
              {hit.snippet && hit.title ? (
                <p className="text-sm text-ink-muted">{hit.snippet}</p>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
