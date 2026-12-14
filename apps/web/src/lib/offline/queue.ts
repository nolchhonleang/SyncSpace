'use client';

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { syncApi } from '@/lib/api/endpoints';

type QueuedOp = {
  id?: number;
  clientId: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  operation: string;
  payload: Record<string, unknown>;
  clientUpdatedAt: string;
  createdAt: string;
};

interface SyncDB extends DBSchema {
  queue: {
    key: number;
    value: QueuedOp;
    indexes: { 'by-workspace': string };
  };
}

let dbPromise: Promise<IDBPDatabase<SyncDB>> | null = null;

function getDb() {
  if (typeof window === 'undefined') {
    throw new Error('IndexedDB is browser-only');
  }
  if (!dbPromise) {
    dbPromise = openDB<SyncDB>('syncspace-offline', 1, {
      upgrade(db) {
        const store = db.createObjectStore('queue', {
          keyPath: 'id',
          autoIncrement: true,
        });
        store.createIndex('by-workspace', 'workspaceId');
      },
    });
  }
  return dbPromise;
}

export function createClientId() {
  return `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function enqueueTaskUpdate(
  workspaceId: string,
  entityId: string,
  payload: Record<string, unknown>,
  operation = 'update',
) {
  const db = await getDb();
  const op: QueuedOp = {
    clientId: createClientId(),
    workspaceId,
    entityType: 'task',
    entityId,
    operation,
    payload,
    clientUpdatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  await db.add('queue', op);
  return op;
}

export async function listQueued(workspaceId?: string) {
  const db = await getDb();
  if (workspaceId) {
    return db.getAllFromIndex('queue', 'by-workspace', workspaceId);
  }
  return db.getAll('queue');
}

export async function clearQueued(ids: number[]) {
  const db = await getDb();
  const tx = db.transaction('queue', 'readwrite');
  await Promise.all(ids.map((id) => tx.store.delete(id)));
  await tx.done;
}

export async function flushQueue(workspaceId: string) {
  const items = await listQueued(workspaceId);
  if (!items.length) return { pushed: 0 };

  const result = await syncApi.push({
    workspaceId,
    operations: items.map((item) => ({
      clientId: item.clientId,
      entityType: item.entityType,
      entityId: item.entityId,
      operation: item.operation,
      payload: item.payload,
      clientUpdatedAt: item.clientUpdatedAt,
    })),
  });

  const ids = items.map((i) => i.id).filter((id): id is number => typeof id === 'number');
  await clearQueued(ids);
  return { pushed: items.length, result };
}

export async function updateTaskOnlineOrQueue(
  workspaceId: string,
  taskId: string,
  payload: Record<string, unknown>,
  onlineUpdater: () => Promise<unknown>,
) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    await enqueueTaskUpdate(workspaceId, taskId, payload);
    return { queued: true };
  }
  try {
    await onlineUpdater();
    return { queued: false };
  } catch {
    await enqueueTaskUpdate(workspaceId, taskId, payload);
    return { queued: true };
  }
}
