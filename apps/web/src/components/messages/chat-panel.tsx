'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { messagesApi } from '@/lib/api/endpoints';
import {
  connectSocket,
  emitTypingStart,
  emitTypingStop,
  SOCKET_EVENTS,
} from '@/lib/socket';
import { formatRelative } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuthStore } from '@/stores/auth-store';

type Channel = {
  id: string;
  name: string;
  type: string;
};

type Message = {
  id: string;
  content: string;
  createdAt: string;
  author?: { id: string; displayName: string };
};

export function ChatPanel({ workspaceId }: { workspaceId: string }) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [channelId, setChannelId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const channelsQuery = useQuery({
    queryKey: ['channels', workspaceId],
    queryFn: () => messagesApi.channels(workspaceId) as Promise<Channel[] | { items: Channel[] }>,
  });

  const channels = useMemo(() => {
    const raw = channelsQuery.data;
    if (!raw) return [];
    return Array.isArray(raw) ? raw : raw.items ?? [];
  }, [channelsQuery.data]);

  useEffect(() => {
    if (!channelId && channels[0]) setChannelId(channels[0].id);
  }, [channels, channelId]);

  const messagesQuery = useQuery({
    queryKey: ['messages', channelId],
    queryFn: async () => {
      const res = (await messagesApi.list(channelId!)) as
        | Message[]
        | { items: Message[] };
      return Array.isArray(res) ? res : res.items ?? [];
    },
    enabled: !!channelId,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) => messagesApi.send(channelId!, { content }),
    onSuccess: () => {
      setDraft('');
      void qc.invalidateQueries({ queryKey: ['messages', channelId] });
      emitTypingStop(workspaceId, channelId!);
    },
  });

  useEffect(() => {
    if (!channelId) return;
    const socket = connectSocket();

    const onNew = (payload: { payload?: Message } | Message) => {
      const msg = 'payload' in payload && payload.payload ? payload.payload : (payload as Message);
      if (!msg?.id) return;
      void qc.invalidateQueries({ queryKey: ['messages', channelId] });
    };

    const onTypingStart = (data: { channelId: string; userId: string; displayName?: string }) => {
      if (data.channelId !== channelId || data.userId === user?.id) return;
      setTypingUsers((prev) => ({ ...prev, [data.userId]: data.displayName ?? 'Someone' }));
    };

    const onTypingStop = (data: { channelId: string; userId: string }) => {
      if (data.channelId !== channelId) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        delete next[data.userId];
        return next;
      });
    };

    socket.on(SOCKET_EVENTS.MESSAGE_NEW, onNew);
    socket.on(SOCKET_EVENTS.TYPING_START, onTypingStart);
    socket.on(SOCKET_EVENTS.TYPING_STOP, onTypingStop);

    return () => {
      socket.off(SOCKET_EVENTS.MESSAGE_NEW, onNew);
      socket.off(SOCKET_EVENTS.TYPING_START, onTypingStart);
      socket.off(SOCKET_EVENTS.TYPING_STOP, onTypingStop);
    };
  }, [channelId, qc, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesQuery.data]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !channelId) return;
    sendMutation.mutate(content);
  };

  const onDraftChange = (value: string) => {
    setDraft(value);
    if (!channelId) return;
    emitTypingStart(workspaceId, channelId);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTypingStop(workspaceId, channelId), 1200);
  };

  if (channelsQuery.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (!channels.length) {
    return (
      <EmptyState
        title="No channels yet"
        description="Create a workspace channel from the API or seed data to start messaging."
      />
    );
  }

  const typingLabel = Object.values(typingUsers);
  const messages = messagesQuery.data ?? [];

  return (
    <div className="grid min-h-[560px] overflow-hidden rounded-lg border border-line bg-surface-raised lg:grid-cols-[220px_1fr]">
      <aside className="border-b border-line lg:border-b-0 lg:border-r">
        <div className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
          Channels
        </div>
        <div className="space-y-0.5 px-2 pb-3">
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setChannelId(ch.id)}
              className={`nav-link w-full text-left ${channelId === ch.id ? 'nav-link-active' : ''}`}
            >
              # {ch.name}
            </button>
          ))}
        </div>
      </aside>
      <div className="flex flex-col">
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-semibold">
            #{channels.find((c) => c.id === channelId)?.name ?? 'channel'}
          </h2>
          {typingLabel.length ? (
            <p className="animate-pulse-soft text-xs text-brand-700">
              {typingLabel.join(', ')} typing…
            </p>
          ) : (
            <p className="text-xs text-ink-subtle">Realtime messaging</p>
          )}
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messagesQuery.isLoading ? <Spinner /> : null}
          {messages.map((m) => (
            <div key={m.id} className="rounded-md bg-surface-muted/70 px-3 py-2">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-ink">
                  {m.author?.displayName ?? 'User'}
                </span>
                <span className="text-xs text-ink-subtle">{formatRelative(m.createdAt)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{m.content}</p>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-line p-3">
          <input
            className="input"
            placeholder="Write a message…"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={sendMutation.isPending}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
