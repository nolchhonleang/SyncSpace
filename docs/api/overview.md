# SyncSpace API Overview

Base URL (local): `http://localhost:4000/api/v1`

Interactive docs: `http://localhost:4000/docs`

## Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/register` | Public | Create account |
| POST | `/auth/login` | Public | Issue access + refresh tokens |
| POST | `/auth/refresh` | Public | Rotate refresh token |
| POST | `/auth/verify-email` | Public | Verify email token |
| POST | `/auth/forgot-password` | Public | Request reset token |
| POST | `/auth/reset-password` | Public | Reset password |
| POST | `/auth/logout` | Bearer | Revoke session |
| GET | `/auth/me` | Bearer | Current principal |
| GET | `/auth/sessions` | Bearer | List sessions |

## Workspaces & orgs

| Method | Path | Notes |
|--------|------|------|
| POST/GET | `/organizations` | Create/list orgs |
| POST/GET | `/workspaces` | Create/list memberships |
| GET/PATCH | `/workspaces/:workspaceId` | Workspace detail/settings |
| GET/POST | `/workspaces/:workspaceId/members` / invitations | Membership |

Most workspace-scoped routes require `workspaceId` query/body and enforce RBAC via `WorkspacePermissionGuard`.

## Collaboration resources

- `/projects`, `/tasks`, `/tasks/board/:projectId`, `/tasks/reorder`
- `/messages/channels`, `/messages/channels/:id`
- `/documents`, `/documents/:id/state`
- `/notifications`, `/files`, `/search`, `/workflows`, `/activity`, `/analytics/dashboard`
- `/sync/push`, `/sync/pending`

## Realtime

Socket.IO namespace: `/realtime`

Auth: `handshake.auth.token` = access JWT

Events include `workspace:join`, `presence:update`, `message:new`, `task:updated`, `notification:new`, typing indicators.
