'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressRing } from '@/components/charts/progress-ring';
import { RangeProgress } from '@/components/charts/range-progress';
import { BarChart } from '@/components/charts/bar-chart';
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

const PRIORITY_COLORS: Record<string, string> = {
  LOW: '#94a3b8',
  MEDIUM: '#38bdf8',
  HIGH: '#f59e0b',
  URGENT: '#ef4444',
};

type DashboardPayload = {
  generatedAt: string;
  totals: {
    projects: number;
    activeTasks: number;
    completedTasks: number;
    overdueTasks: number;
    members: number;
    unreadNotifications: number;
  };
  projectProgress: Array<{ id: string; name: string; progress: number; color?: string | null }>;
  taskStatusBreakdown?: Array<{ status: string; count: number }>;
  taskPriorityBreakdown?: Array<{ priority: string; count: number }>;
};

export default function AnalyticsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics', 'dashboard', workspaceId],
    queryFn: () => analyticsApi.dashboard(workspaceId) as Promise<DashboardPayload>,
  });

  if (isLoading) return <Spinner className="mt-8" />;
  if (error || !data) {
    return (
      <p className="text-danger" role="alert">
        Failed to load analytics.
      </p>
    );
  }

  const totalTracked = data.totals.completedTasks + data.totals.activeTasks;
  const completionRate =
    totalTracked > 0 ? Math.round((data.totals.completedTasks / totalTracked) * 100) : 0;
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

  const priorityBars = (data.taskPriorityBreakdown ?? []).map((row) => ({
    id: row.priority,
    label: row.priority,
    value: row.count,
    color: PRIORITY_COLORS[row.priority] ?? '#14b8a6',
  }));

  const projectBars = data.projectProgress.map((p) => ({
    id: p.id,
    label: p.name,
    value: p.progress ?? 0,
    color: p.color || '#14b8a6',
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Analytics"
        description={`Live workspace metrics · generated ${formatRelative(data.generatedAt)}`}
      />

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <section className="card-panel flex flex-col items-center justify-center gap-4 p-6 sm:flex-row lg:flex-col">
          <ProgressRing value={completionRate} label="Done" sublabel="completion" size={132} />
          <ProgressRing
            value={avgProgress}
            label="Avg"
            sublabel="projects"
            size={112}
            color="#0ea5e9"
          />
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Active tasks', value: data.totals.activeTasks },
            { label: 'Completed', value: data.totals.completedTasks },
            { label: 'Overdue', value: data.totals.overdueTasks },
            { label: 'Projects', value: data.totals.projects },
          ].map((card) => (
            <div key={card.label} className="card-panel p-5">
              <p className="text-xs uppercase tracking-wide text-ink-subtle">{card.label}</p>
              <p className="mt-2 font-display text-3xl font-bold text-ink">{card.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card-panel p-5">
          <h2 className="font-semibold text-ink">Task status mix</h2>
          <p className="mt-1 text-sm text-ink-muted">Distribution across the workspace backlog.</p>
          <div className="mt-5">
            <DonutChart
              data={statusSlices}
              centerLabel="tasks"
              centerValue={statusSlices.reduce((s, d) => s + d.value, 0)}
            />
          </div>
        </section>

        <section className="card-panel p-5">
          <h2 className="font-semibold text-ink">Open work by priority</h2>
          <p className="mt-1 text-sm text-ink-muted">Active tasks only (excludes done / cancelled).</p>
          <div className="mt-4">
            <BarChart data={priorityBars} valueSuffix="" height={200} />
          </div>
        </section>
      </div>

      <section className="card-panel p-5">
        <h2 className="font-semibold text-ink">Project progress</h2>
        <p className="mt-1 text-sm text-ink-muted">Range completion for each active project.</p>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            {data.projectProgress.map((p) => (
              <RangeProgress
                key={p.id}
                label={p.name}
                value={p.progress ?? 0}
                color={p.color || '#14b8a6'}
              />
            ))}
            {!data.projectProgress.length ? (
              <p className="text-sm text-ink-muted">No projects to chart yet.</p>
            ) : null}
          </div>
          <BarChart data={projectBars} height={220} />
        </div>
      </section>
    </div>
  );
}
