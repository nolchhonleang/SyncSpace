'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { activityApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { formatRelative } from '@/lib/utils';

type Activity = {
  id: string;
  type: string;
  summary?: string;
  createdAt: string;
  actor?: { displayName: string };
};

export default function ActivityPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['activity', workspaceId],
    queryFn: async () => {
      const res = (await activityApi.list(workspaceId)) as Activity[] | { items: Activity[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Activity</h1>
        <p className="page-subtitle">Recent workspace events.</p>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <EmptyState title="No activity yet" />
      ) : (
        <ol className="relative space-y-0 border-l border-line pl-6">
          {data.map((a) => (
            <li key={a.id} className="relative pb-6">
              <span className="absolute -left-[1.625rem] top-1 h-3 w-3 rounded-full border-2 border-brand-600 bg-surface-raised" />
              <p className="text-sm">
                <span className="font-semibold">{a.actor?.displayName ?? 'Someone'}</span>{' '}
                <span className="text-ink-muted">{a.summary ?? a.type}</span>
              </p>
              <p className="mt-1 text-xs text-ink-subtle">{formatRelative(a.createdAt)}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
