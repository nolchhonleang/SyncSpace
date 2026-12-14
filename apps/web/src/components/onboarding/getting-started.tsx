'use client';

import Link from 'next/link';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type GettingStartedStats = {
  projects: number;
  members: number;
  messages: number;
  documents?: number;
};

export function GettingStarted({
  workspaceId,
  stats,
}: {
  workspaceId: string;
  stats: GettingStartedStats;
}) {
  const steps = [
    {
      id: 'project',
      label: 'Create your first project',
      href: `/app/w/${workspaceId}/projects`,
      done: stats.projects > 0,
      hint: 'Boards and tasks live inside projects.',
    },
    {
      id: 'invite',
      label: 'Invite a teammate',
      href: `/app/w/${workspaceId}/members`,
      done: stats.members > 1,
      hint: 'Collaboration starts with a second seat.',
    },
    {
      id: 'message',
      label: 'Say hello in Messages',
      href: `/app/w/${workspaceId}/messages`,
      done: stats.messages > 0,
      hint: 'Channels keep decisions next to the work.',
    },
    {
      id: 'document',
      label: 'Open a shared document',
      href: `/app/w/${workspaceId}/documents`,
      done: (stats.documents ?? 0) > 0,
      hint: 'Live docs sync as your team types.',
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  if (completed === steps.length) return null;

  return (
    <section className="card-panel overflow-hidden">
      <div className="border-b border-line bg-surface-muted/60 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-ink">Getting started</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              {completed} of {steps.length} setup steps complete
            </p>
          </div>
          <div
            className="h-2 w-28 overflow-hidden rounded-full bg-surface-raised"
            role="progressbar"
            aria-valuenow={completed}
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-label="Onboarding progress"
          >
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-300"
              style={{ width: `${(completed / steps.length) * 100}%` }}
            />
          </div>
        </div>
      </div>
      <ul className="divide-y divide-line">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className={cn(
                'flex items-start gap-3 px-5 py-3.5 transition hover:bg-surface-muted/50',
                step.done && 'opacity-70',
              )}
            >
              {step.done ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-ink-subtle" aria-hidden />
              )}
              <span>
                <span className="block text-sm font-medium text-ink">{step.label}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">{step.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
