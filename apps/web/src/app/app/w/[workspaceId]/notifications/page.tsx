'use client';

import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { formatRelative } from '@/lib/utils';

type Notification = {
  id: string;
  title?: string;
  body?: string;
  type: string;
  readAt?: string | null;
  createdAt: string;
};

export default function NotificationsPage() {
  useParams<{ workspaceId: string }>();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: async () => {
      const res = (await notificationsApi.list()) as
        | Notification[]
        | { items: Notification[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAll = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Mentions, assignments, and system alerts.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => markAll.mutate()}>
          Mark all read
        </button>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState title="You're all caught up" />
      ) : (
        <div className="card-panel divide-y divide-line">
          {data.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-surface-muted/50 ${
                !n.readAt ? 'bg-brand-50/40 dark:bg-brand-900/20' : ''
              }`}
              onClick={() => {
                if (!n.readAt) markRead.mutate(n.id);
              }}
            >
              <div>
                <p className="font-medium">{n.title ?? n.type}</p>
                {n.body ? <p className="text-sm text-ink-muted">{n.body}</p> : null}
              </div>
              <span className="shrink-0 text-xs text-ink-subtle">
                {formatRelative(n.createdAt)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
