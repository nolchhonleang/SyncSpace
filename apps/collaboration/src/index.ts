import express from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.COLLAB_PORT ?? 4001);
const JWT_SECRET = process.env.JWT_ACCESS_SECRET ?? 'change-me-access-secret-min-32-chars-long!!';
const PERSIST_DIR = process.env.YJS_PERSISTENCE_DIR ?? path.join(process.cwd(), 'data', 'yjs');
const messageSync = 0;
const messageAwareness = 1;

fs.mkdirSync(PERSIST_DIR, { recursive: true });

type DocRoom = {
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  sockets: Set<WebSocket>;
};

const rooms = new Map<string, DocRoom>();

function docFile(name: string) {
  return path.join(PERSIST_DIR, `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}.bin`);
}

function getRoom(docName: string): DocRoom {
  let room = rooms.get(docName);
  if (room) return room;

  const doc = new Y.Doc();
  const file = docFile(docName);
  if (fs.existsSync(file)) {
    Y.applyUpdate(doc, new Uint8Array(fs.readFileSync(file)));
  }
  doc.on('update', (update: Uint8Array, origin: unknown) => {
    fs.writeFileSync(file, Buffer.from(Y.encodeStateAsUpdate(doc)));
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageSync);
    syncProtocol.writeUpdate(encoder, update);
    const message = encoding.toUint8Array(encoder);
    for (const sock of room!.sockets) {
      if (sock !== origin && sock.readyState === WebSocket.OPEN) {
        sock.send(message);
      }
    }
  });

  const awareness = new awarenessProtocol.Awareness(doc);
  awareness.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }) => {
    const changed = added.concat(updated, removed);
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageAwareness);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(awareness, changed),
    );
    const message = encoding.toUint8Array(encoder);
    for (const sock of room!.sockets) {
      if (sock.readyState === WebSocket.OPEN) sock.send(message);
    }
  });

  room = { doc, awareness, sockets: new Set() };
  rooms.set(docName, room);
  return room;
}

function send(conn: WebSocket, message: Uint8Array) {
  if (conn.readyState === WebSocket.OPEN) conn.send(message);
}

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'syncspace-collaboration',
    rooms: rooms.size,
    timestamp: new Date().toISOString(),
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const token = url.searchParams.get('token') ?? '';
    jwt.verify(token, JWT_SECRET);
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  } catch {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
  }
});

wss.on('connection', (conn, req) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const docName = decodeURIComponent(url.pathname.replace(/^\//, '') || 'default');
  const room = getRoom(docName);
  room.sockets.add(conn);

  {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageSync);
    syncProtocol.writeSyncStep1(encoder, room.doc);
    send(conn, encoding.toUint8Array(encoder));
  }

  {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageAwareness);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(room.awareness, Array.from(room.awareness.getStates().keys())),
    );
    send(conn, encoding.toUint8Array(encoder));
  }

  conn.on('message', (data: Buffer) => {
    const decoder = decoding.createDecoder(new Uint8Array(data));
    const messageType = decoding.readVarUint(decoder);
    if (messageType === messageSync) {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, messageSync);
      syncProtocol.readSyncMessage(decoder, encoder, room.doc, conn);
      if (encoding.length(encoder) > 1) {
        send(conn, encoding.toUint8Array(encoder));
      }
    } else if (messageType === messageAwareness) {
      awarenessProtocol.applyAwarenessUpdate(
        room.awareness,
        decoding.readVarUint8Array(decoder),
        conn,
      );
    }
  });

  conn.on('close', () => {
    room.sockets.delete(conn);
    awarenessProtocol.removeAwarenessStates(
      room.awareness,
      Array.from(room.awareness.getStates().keys()).filter((clientId) => {
        const state = room.awareness.getStates().get(clientId) as { socketId?: string } | undefined;
        return !state;
      }),
      null,
    );
  });
});

server.listen(PORT, () => {
  console.log(`SyncSpace collaboration server on :${PORT}`);
});
