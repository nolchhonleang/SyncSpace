'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { tasksApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

type Task = {
  id: string;
  title: string;
  dueDate?: string | null;
  status: string;
};

export default function CalendarPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const today = useMemo(() => new Date(), []);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', 'mine', workspaceId],
    queryFn: async () => {
      const res = (await tasksApi.mine(workspaceId)) as Task[] | { items: Task[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
  });

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(today));
    const end = endOfWeek(endOfMonth(today));
    return eachDayOfInterval({ start, end });
  }, [today]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of data ?? []) {
      if (!task.dueDate) continue;
      const key = format(new Date(task.dueDate), 'yyyy-MM-dd');
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [data]);

  const weekLabels = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(today),
        end: addDays(startOfWeek(today), 6),
      }),
    [today],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Calendar</h1>
        <p className="page-subtitle">{format(today, 'MMMM yyyy')} · tasks with due dates</p>
      </div>

      {isLoading ? (
        <Spinner />
      ) : (
        <div className="card-panel overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-surface-muted/50 text-center text-xs font-semibold uppercase tracking-wide text-ink-subtle">
            {weekLabels.map((d) => (
              <div key={d.toISOString()} className="px-2 py-3">
                {format(d, 'EEE')}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const tasks = tasksByDay.get(key) ?? [];
              return (
                <div
                  key={key}
                  className={cn(
                    'min-h-28 border-b border-r border-line p-2',
                    !isSameMonth(day, today) && 'bg-surface-muted/30 text-ink-subtle',
                  )}
                >
                  <div
                    className={cn(
                      'mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                      isSameDay(day, today) && 'bg-brand-600 text-white',
                    )}
                  >
                    {format(day, 'd')}
                  </div>
                  <div className="space-y-1">
                    {tasks.slice(0, 3).map((t) => (
                      <Link
                        key={t.id}
                        href={`/app/w/${workspaceId}/tasks/${t.id}`}
                        className="block truncate rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-800 hover:bg-brand-100 dark:bg-brand-900/40 dark:text-brand-100"
                      >
                        {t.title}
                      </Link>
                    ))}
                    {tasks.length > 3 ? (
                      <p className="text-[10px] text-ink-subtle">+{tasks.length - 3} more</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
