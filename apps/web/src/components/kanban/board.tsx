'use client';

import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
  type DragStartEvent,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { TaskStatus } from '@syncspace/types';
import type { TaskCard } from '@/lib/api/endpoints';
import { tasksApi } from '@/lib/api/endpoints';
import { cn, statusLabel } from '@/lib/utils';
import { enqueueTaskUpdate } from '@/lib/offline/queue';
import { useUiStore } from '@/stores/ui-store';
import Link from 'next/link';

const COLUMNS: TaskStatus[] = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

function normalizeBoard(
  data:
    | Array<{ status: TaskStatus; tasks: TaskCard[] }>
    | Record<string, TaskCard[]>
    | { columns?: Record<string, TaskCard[]>; tasks?: TaskCard[] }
    | TaskCard[],
): Record<TaskStatus, TaskCard[]> {
  const empty = Object.fromEntries(COLUMNS.map((c) => [c, [] as TaskCard[]])) as Record<
    TaskStatus,
    TaskCard[]
  >;

  if (!data) return empty;

  if (Array.isArray(data)) {
    if (data.length && 'status' in data[0] && 'tasks' in data[0]) {
      for (const col of data as Array<{ status: TaskStatus; tasks: TaskCard[] }>) {
        if (!empty[col.status]) continue;
        empty[col.status] = [...col.tasks].sort((a, b) => a.position - b.position);
      }
      return empty;
    }
    for (const task of data as TaskCard[]) {
      if (empty[task.status]) empty[task.status].push(task);
    }
    for (const status of COLUMNS) {
      empty[status].sort((a, b) => a.position - b.position);
    }
    return empty;
  }

  const record = data as { columns?: Record<string, TaskCard[]>; tasks?: TaskCard[] } & Record<
    string,
    TaskCard[]
  >;
  const source = record.columns ?? record;

  for (const status of COLUMNS) {
    const tasks = (source[status] as TaskCard[] | undefined) ?? [];
    empty[status] = [...tasks].sort((a, b) => a.position - b.position);
  }

  if (COLUMNS.every((status) => empty[status].length === 0) && Array.isArray(record.tasks)) {
    for (const task of record.tasks) {
      if (empty[task.status]) empty[task.status].push(task);
    }
    for (const status of COLUMNS) {
      empty[status].sort((a, b) => a.position - b.position);
    }
  }

  return empty;
}

function TaskItem({
  task,
  workspaceId,
  projectId,
}: {
  task: TaskCard;
  workspaceId: string;
  projectId: string;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { status: task.status },
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'card-panel cursor-grab touch-none p-3 active:cursor-grabbing',
        isDragging && 'opacity-40',
      )}
      {...attributes}
      {...listeners}
    >
      <Link
        href={`/app/w/${workspaceId}/tasks/${task.id}?projectId=${projectId}`}
        className="block"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-medium text-ink">{task.title}</p>
        <div className="mt-2 flex items-center gap-2">
          <span
            className={cn(
              'badge',
              task.priority === 'URGENT' && 'bg-danger-soft text-danger',
              task.priority === 'HIGH' && 'bg-warning-soft text-warning',
              task.priority === 'MEDIUM' && 'bg-brand-50 text-brand-800',
              task.priority === 'LOW' && 'bg-surface-muted text-ink-muted',
            )}
          >
            {task.priority}
          </span>
          {task.dueDate ? (
            <span className="text-xs text-ink-subtle">
              {new Date(task.dueDate).toLocaleDateString()}
            </span>
          ) : null}
        </div>
      </Link>
    </div>
  );
}

function Column({
  status,
  tasks,
  workspaceId,
  projectId,
}: {
  status: TaskStatus;
  tasks: TaskCard[];
  workspaceId: string;
  projectId: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex w-72 shrink-0 flex-col rounded-lg border border-line bg-surface-muted/60',
        isOver && 'ring-2 ring-brand-600/40',
      )}
    >
      <div className="flex items-center justify-between px-3 py-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          {statusLabel(status)}
        </h3>
        <span className="badge bg-surface-raised text-ink-muted">{tasks.length}</span>
      </div>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2 px-2 pb-3">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              workspaceId={workspaceId}
              projectId={projectId}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

export function KanbanBoard({
  projectId,
  workspaceId,
  initial,
  onChanged,
}: {
  projectId: string;
  workspaceId: string;
  initial: unknown;
  onChanged?: () => void;
}) {
  const [columns, setColumns] = useState(() => normalizeBoard(initial as never));
  const [activeId, setActiveId] = useState<string | null>(null);
  const online = useUiStore((s) => s.online);
  const setPending = useUiStore((s) => s.setPendingSyncCount);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const activeTask = useMemo(() => {
    if (!activeId) return null;
    for (const status of COLUMNS) {
      const found = columns[status].find((t) => t.id === activeId);
      if (found) return found;
    }
    return null;
  }, [activeId, columns]);

  const findContainer = (id: string): TaskStatus | null => {
    if (COLUMNS.includes(id as TaskStatus)) return id as TaskStatus;
    for (const status of COLUMNS) {
      if (columns[status].some((t) => t.id === id)) return status;
    }
    return null;
  };

  const persist = async (next: Record<TaskStatus, TaskCard[]>) => {
    const updates = COLUMNS.flatMap((status) =>
      next[status].map((task, index) => ({
        id: task.id,
        status,
        position: index,
      })),
    );

    if (!online) {
      for (const u of updates) {
        await enqueueTaskUpdate(workspaceId, u.id, {
          status: u.status,
          position: u.position,
          projectId,
        });
      }
      const { listQueued } = await import('@/lib/offline/queue');
      const remaining = await listQueued(workspaceId);
      setPending(remaining.length);
      return;
    }

    try {
      await tasksApi.reorder({ projectId, updates });
      onChanged?.();
    } catch {
      for (const u of updates) {
        await enqueueTaskUpdate(workspaceId, u.id, {
          status: u.status,
          position: u.position,
          projectId,
        });
      }
      const { listQueued } = await import('@/lib/offline/queue');
      const remaining = await listQueued(workspaceId);
      setPending(remaining.length);
    }
  };

  const onDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const activeContainer = findContainer(String(active.id));
    const overContainer = findContainer(String(over.id));
    if (!activeContainer || !overContainer) return;

    setColumns((prev) => {
      const next = { ...prev, [activeContainer]: [...prev[activeContainer]], [overContainer]: [...prev[overContainer]] };
      const activeIndex = next[activeContainer].findIndex((t) => t.id === active.id);
      if (activeIndex < 0) return prev;

      if (activeContainer === overContainer) {
        const overIndex = next[overContainer].findIndex((t) => t.id === over.id);
        next[activeContainer] = arrayMove(
          next[activeContainer],
          activeIndex,
          overIndex < 0 ? next[activeContainer].length - 1 : overIndex,
        ).map((t, i) => ({ ...t, position: i, status: activeContainer }));
      } else {
        const [moved] = next[activeContainer].splice(activeIndex, 1);
        const overIndex = next[overContainer].findIndex((t) => t.id === over.id);
        const insertAt = overIndex < 0 ? next[overContainer].length : overIndex;
        next[overContainer].splice(insertAt, 0, {
          ...moved,
          status: overContainer,
        });
        next[activeContainer] = next[activeContainer].map((t, i) => ({
          ...t,
          position: i,
          status: activeContainer,
        }));
        next[overContainer] = next[overContainer].map((t, i) => ({
          ...t,
          position: i,
          status: overContainer,
        }));
      }

      void persist(next);
      return next;
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-4">
        {COLUMNS.map((status) => (
          <Column
            key={status}
            status={status}
            tasks={columns[status]}
            workspaceId={workspaceId}
            projectId={projectId}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? (
          <div className="card-panel w-72 p-3 shadow-lift">
            <p className="text-sm font-medium">{activeTask.title}</p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
