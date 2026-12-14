'use client';

import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { tasksApi } from '@/lib/api/endpoints';
import { Spinner } from '@/components/ui/spinner';

export default function TaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const qc = useQueryClient();
  const [comment, setComment] = useState('');
  const query = useQuery({
    queryKey: ['task', taskId],
    queryFn: () =>
      tasksApi.get(taskId) as Promise<{
        id: string;
        title: string;
        description?: string | null;
        status: string;
        priority: string;
        comments?: Array<{ id: string; body: string; author: { displayName: string } }>;
      }>,
  });
  const addComment = useMutation({
    mutationFn: () => tasksApi.comment(taskId, { body: comment }),
    onSuccess: async () => {
      setComment('');
      await qc.invalidateQueries({ queryKey: ['task', taskId] });
    },
  });

  if (query.isLoading || !query.data) {
    return (
      <div className="flex justify-center py-16">
        <Spinner label="Loading task…" />
      </div>
    );
  }

  const task = query.data;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-ink-subtle">
          {task.status} · {task.priority}
        </p>
        <h1 className="font-display text-2xl font-semibold">{task.title}</h1>
        <p className="mt-3 whitespace-pre-wrap text-sm text-ink-muted">
          {task.description || 'No description'}
        </p>
      </div>
      <section className="space-y-3 rounded-xl border border-line bg-surface-raised p-5 shadow-soft">
        <h2 className="font-semibold">Comments</h2>
        <ul className="space-y-2 text-sm">
          {(task.comments ?? []).map((c) => (
            <li key={c.id} className="rounded-lg bg-surface-muted px-3 py-2">
              <span className="font-medium">{c.author.displayName}</span>: {c.body}
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (comment.trim()) addComment.mutate();
          }}
        >
          <input
            className="input"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add a comment"
          />
          <button type="submit" className="btn-primary">
            Post
          </button>
        </form>
      </section>
    </div>
  );
}
