'use client';

import { useParams } from 'next/navigation';
import { ChatPanel } from '@/components/messages/chat-panel';

export default function MessagesPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Messages</h1>
        <p className="page-subtitle">Realtime channels with typing indicators.</p>
      </div>
      <ChatPanel workspaceId={workspaceId} />
    </div>
  );
}
