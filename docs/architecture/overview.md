# SyncSpace Architecture

## Style

SyncSpace is a **modular monolith** with a dedicated collaboration process:

- `apps/api` — NestJS REST + Socket.IO realtime gateway
- `apps/web` — Next.js App Router frontend
- `apps/collaboration` — Yjs websocket server for CRDT document sync
- `packages/*` — shared types, validation, config, utilities

## Domains

1. Identity & Authentication
2. Organizations & Workspaces
3. Membership & RBAC
4. Projects & Tasks
5. Collaborative Documents
6. Realtime Communication
7. Comments & Activity
8. Notifications
9. File Management
10. Search
11. Administration / Audit
12. Reporting & Analytics
13. Workflow Automation
14. Offline Sync

## Realtime

Socket.IO namespace `/realtime` authenticates JWT tokens, joins `workspace:{id}` rooms only after membership verification, and emits resource events (`task:*`, `message:*`, `notification:new`, presence).

Document collaboration uses Yjs over websockets on the collaboration service. Document snapshots can also be persisted through the API (`POST /documents/:id/state`).

## Offline sync

Eligible task updates are queued in IndexedDB. On reconnect, the client pushes idempotent operations to `POST /sync/push`. Conflicts are returned explicitly when the server version is newer.

## Tenancy

All workspace-scoped queries require membership. Cross-tenant access returns 404/403. Audit events record privileged actions without storing secrets.
