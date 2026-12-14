'use client';

import { io, Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@syncspace/config';
import { getAccessToken } from '@/lib/api/client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(): Socket {
  if (socket?.connected) return socket;

  const token = getAccessToken();
  socket = io(`${SOCKET_URL}/realtime`, {
    autoConnect: true,
    transports: ['websocket', 'polling'],
    auth: { token },
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function joinWorkspace(workspaceId: string) {
  const s = connectSocket();
  s.emit(SOCKET_EVENTS.JOIN_WORKSPACE, { workspaceId });
}

export function leaveWorkspace(workspaceId: string) {
  socket?.emit(SOCKET_EVENTS.LEAVE_WORKSPACE, { workspaceId });
}

export function emitTypingStart(workspaceId: string, channelId: string) {
  socket?.emit(SOCKET_EVENTS.TYPING_START, { workspaceId, channelId });
}

export function emitTypingStop(workspaceId: string, channelId: string) {
  socket?.emit(SOCKET_EVENTS.TYPING_STOP, { workspaceId, channelId });
}

export { SOCKET_EVENTS };
