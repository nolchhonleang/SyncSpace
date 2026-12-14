'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  FolderKanban,
  MessageSquare,
  FileText,
  Users,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { analyticsApi, documentsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { PageHeader } from '@/components/ui/page-header';
import { GettingStarted } from '@/components/onboarding/getting-started';
import { ProgressRing } from '@/components/charts/progress-ring';
import { RangeProgress } from '@/components/charts/range-progress';
import { DonutChart } from '@/components/charts/donut-chart';
import { formatRelative } from '@/lib/utils';

const STATUS_COLORS: Record<string, string> = {
  BACKLOG: '#64748b',
  TODO: '#94a3b8',
  IN_PROGRESS: '#0ea5e9',
  IN_REVIEW: '#f59e0b',
  DONE: '#14b8a6',
  CANCELLED: '#475569',
};

export default function WorkspaceDashboardPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics', 'dashboard', workspaceId],
    queryFn: () => analyticsApi.dashboard(workspaceId),
    refetchInterval: 30_000,
  });
  const docsQuery = useQuery({
    queryKey: ['documents', workspaceId, 'count'],
    queryFn: async () => {
      const res = (await documentsApi.list(workspaceId)) as unknown[] | { items: unknown[] };
      return Array.isArray(res) ? res.length : res.items?.length ?? 0;
    },
  });

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <p className="text-danger" role="alert">
        Failed to load dashboard analytics. Refresh to try again.
      </p>
    );
  }

  const attention: { label: string; value: number; href: string; tone?: 'danger' | 'warning' }[] =
    [];
  if (data.totals.overdueTasks > 0) {
    attention.push({
      label: 'Overdue tasks',
      value: data.totals.overdueTasks,
      href: `/app/w/${workspaceId}/projects`,
      tone: 'danger',
    });
  }
  if (data.totals.unreadNotifications > 0) {
    attention.push({
      label: 'Unread notifications',
      value: data.totals.unreadNotifications,
      href: `/app/w/${workspaceId}/notifications`,
      tone: 'warning',
    });
  }

  const cards = [
    { label: 'Projects', value: data.totals.projects, href: `/app/w/${workspaceId}/projects` },
    {
      label: 'Active tasks',
      value: data.totals.activeTasks,
      href: `/app/w/${workspaceId}/projects`,
    },
    {
      label: 'Completed',
      value: data.totals.completedTasks,
      href: `/app/w/${workspaceId}/analytics`,
    },
    {
      label: 'Overdue',
      value: data.totals.overdueTasks,
      href: `/app/w/${workspaceId}/calendar`,
    },
    { label: 'Members', value: data.totals.members, href: `/app/w/${workspaceId}/members` },
    {
      label: 'Unread',
      value: data.totals.unreadNotifications,
      href: `/app/w/${workspaceId}/notifications`,
    },
  ];

  const quickActions = [
    {
      href: `/app/w/${workspaceId}/projects`,
      label: 'New project',
      icon: FolderKanban,
    },
    {
      href: `/app/w/${workspaceId}/messages`,
      label: 'Open chat',
      icon: MessageSquare,
    },
    {
      href: `/app/w/${workspaceId}/documents`,
      label: 'Documents',
      icon: FileText,
    },
    {
      href: `/app/w/${workspaceId}/members`,
      label: 'Invite',
      icon: Users,
    },
  ];

  const tracked = data.totals.completedTasks + data.totals.activeTasks;
  const completionRate =
    tracked > 0 ? Math.round((data.totals.completedTasks / tracked) * 100) : 0;
  const avgProgress = data.projectProgress.length
    ? Math.round(
        data.projectProgress.reduce((sum, p) => sum + (p.progress ?? 0), 0) /
          data.projectProgress.length,
      )
    : 0;
  const statusSlices = (data.taskStatusBreakdown ?? []).map((row) => ({
    id: row.status,
    label: row.status.replace(/_/g, ' '),
    value: row.count,
    color: STATUS_COLORS[row.status] ?? '#14b8a6',
  }));

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Dashboard"
        description={`Live workspace analytics · updated ${formatRelative(data.generatedAt)}`}
        actions={
          <Link href={`/app/w/${workspaceId}/projects`} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden />
            New project
          </Link>
        }
      />

      <GettingStarted
        workspaceId={workspaceId}
        stats={{
          projects: data.totals.projects,
          members: data.totals.members,
          messages: data.recentMessages.length,
          documents: docsQuery.data ?? 0,
        }}
      />

      {attention.length ? (
        <section className="grid gap-3 sm:grid-cols-2">
          {attention.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`card-panel flex items-center justify-between p-4 transition hover:shadow-lift ${
                item.tone === 'danger' ? 'border-danger/30' : 'border-warning/30'
              }`}
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                  Needs attention
                </p>
                <p className="mt-1 font-semibold text-ink">
                  {item.value} {item.label.toLowerCase()}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-muted" aria-hidden />
            </Link>
          ))}
        </section>
      ) : null}

      <section className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              href={action.href}
              className="card-panel flex items-center gap-3 p-3.5 transition hover:border-brand-600/40 hover:shadow-soft"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="text-sm font-medium text-ink">{action.label}</span>
            </Link>
          );
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <div className="card-panel flex flex-wrap items-center justify-center gap-6 p-5">
          <ProgressRing value={completionRate} label="Done" size={120} />
          <ProgressRing value={avgProgress} label="Avg" color="#0ea5e9" size={104} />
        </div>
        <div className="card-panel p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-ink">Task mix</h2>
            <Link
              href={`/app/w/${workspaceId}/analytics`}
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              Full analytics
            </Link>
          </div>
          <DonutChart data={statusSlices} size={140} thickness={16} centerLabel="tasks" />
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card-panel p-4 transition hover:shadow-soft">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{c.label}</p>
            <p className="mt-2 font-display text-2xl font-bold text-ink">{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Project progress</h2>
            <Link
              href={`/app/w/${workspaceId}/projects`}
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              View projects
            </Link>
          </div>
          <ul className="mt-4 space-y-4">
            {data.projectProgress.map((p) => (
              <li key={p.id}>
                <RangeProgress
                  label={p.name}
                  value={p.progress ?? 0}
                  color={p.color || '#14b8a6'}
                />
                <Link
                  href={`/app/w/${workspaceId}/projects/${p.id}`}
                  className="mt-1 inline-block text-xs text-brand-700 hover:underline"
                >
                  Open project
                </Link>
              </li>
            ))}
            {!data.projectProgress.length ? (
              <p className="text-sm text-ink-muted">
                No projects yet.{' '}
                <Link href={`/app/w/${workspaceId}/projects`} className="text-brand-700 underline">
                  Create one
                </Link>
              </p>
            ) : null}
          </ul>
        </section>

        <section className="card-panel p-5">
          <h2 className="font-semibold">Upcoming deadlines</h2>
          <ul className="mt-4 space-y-3">
            {data.upcomingDeadlines.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <Link
                    href={`/app/w/${workspaceId}/tasks/${t.id}`}
                    className="font-medium hover:text-brand-700"
                  >
                    {t.title}
                  </Link>
                  <p className="text-xs text-ink-subtle">{t.project.name}</p>
                </div>
                <span className="shrink-0 text-xs text-ink-muted">
                  {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                </span>
              </li>
            ))}
            {!data.upcomingDeadlines.length ? (
              <p className="text-sm text-ink-muted">No deadlines in the next 7 days.</p>
            ) : null}
          </ul>
        </section>

        <section className="card-panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent activity</h2>
            <Link
              href={`/app/w/${workspaceId}/activity`}
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              View all
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="text-sm">
                <p className="text-ink">
                  <span className="font-medium">{a.actor?.displayName ?? 'Someone'}</span>{' '}
                  <span className="text-ink-muted">{a.summary ?? a.type}</span>
                </p>
                <p className="text-xs text-ink-subtle">{formatRelative(a.createdAt)}</p>
              </li>
            ))}
            {!data.recentActivity.length ? (
              <p className="text-sm text-ink-muted">Activity will appear as your team works.</p>
            ) : null}
          </ul>
        </section>

        <section className="card-panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent messages</h2>
            <Link
              href={`/app/w/${workspaceId}/messages`}
              className="text-xs font-medium text-brand-700 hover:underline"
            >
              Open chat
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {data.recentMessages.map((m) => (
              <li key={m.id} className="text-sm">
                <p className="font-medium">
                  {m.author.displayName}{' '}
                  <span className="font-normal text-ink-subtle">in #{m.channel.name}</span>
                </p>
                <p className="line-clamp-2 text-ink-muted">{m.content}</p>
              </li>
            ))}
            {!data.recentMessages.length ? (
              <p className="text-sm text-ink-muted">
                No recent messages.{' '}
                <Link href={`/app/w/${workspaceId}/messages`} className="text-brand-700 underline">
                  Start a conversation
                </Link>
              </p>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
