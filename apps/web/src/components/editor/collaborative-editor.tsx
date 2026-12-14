'use client';

import { useEffect, useMemo, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import Placeholder from '@tiptap/extension-placeholder';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { getAccessToken } from '@/lib/api/client';
import { useAuthStore } from '@/stores/auth-store';
import { Spinner } from '@/components/ui/spinner';

const COLLAB_WS = process.env.NEXT_PUBLIC_COLLAB_WS_URL ?? 'ws://localhost:4001';

const COLORS = ['#0F766E', '#0369A1', '#B45309', '#BE123C', '#7C3AED', '#15803D'];

export function CollaborativeEditor({
  documentId,
  title,
}: {
  documentId: string;
  title: string;
}) {
  const user = useAuthStore((s) => s.user);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const ydoc = useMemo(() => new Y.Doc(), []);

  const provider = useMemo(() => {
    const token = getAccessToken() ?? '';
    const p = new WebsocketProvider(COLLAB_WS, documentId, ydoc, {
      params: { token },
    });
    return p;
  }, [documentId, ydoc]);

  useEffect(() => {
    const onStatus = ({ status: s }: { status: string }) => {
      setStatus(s === 'connected' ? 'connected' : s === 'connecting' ? 'connecting' : 'disconnected');
    };
    provider.on('status', onStatus);
    return () => {
      provider.off('status', onStatus);
      provider.destroy();
      ydoc.destroy();
    };
  }, [provider, ydoc]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: false }),
      Placeholder.configure({ placeholder: 'Start collaborating…' }),
      Collaboration.configure({ document: ydoc }),
      CollaborationCursor.configure({
        provider,
        user: {
          name: user?.displayName ?? 'Anonymous',
          color: COLORS[(user?.id?.charCodeAt(0) ?? 0) % COLORS.length],
        },
      }),
    ],
    editorProps: {
      attributes: {
        class:
          'prose prose-slate dark:prose-invert max-w-none min-h-[320px] px-4 py-3 focus:outline-none',
      },
    },
  });

  return (
    <div className="card-panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <p className="text-xs text-ink-muted">
            {status === 'connected'
              ? 'Live collaboration connected'
              : status === 'connecting'
                ? 'Connecting to collaboration server…'
                : 'Disconnected — edits stay local until reconnect'}
          </p>
        </div>
        {status === 'connecting' ? <Spinner /> : null}
        {status === 'connected' ? (
          <span className="badge bg-success-soft text-success">Live</span>
        ) : null}
        {status === 'disconnected' ? (
          <span className="badge bg-warning-soft text-warning">Offline</span>
        ) : null}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
