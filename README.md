# SyncSpace

**Work together. Stay synchronized. Build together.**

[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933.svg)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9-F69220.svg)](https://pnpm.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000.svg)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-API-E0234E.svg)](https://nestjs.com/)

SyncSpace is an open-source **real-time collaborative workspace** for teams that need projects, Kanban boards, messaging, live documents, files, search, analytics, and offline-aware sync in one permission-aware platform.

It is **not** an AI product. Collaboration is powered by REST APIs, Socket.IO, TipTap, and Yjs CRDTs.

**Author:** [Nol Chhonleang](https://github.com/nolchhonleang)

---

## Why SyncSpace

Modern teams bounce between boards, chat apps, and document tools that do not stay synchronized. SyncSpace keeps delivery work, conversations, and collaborative writing in one workspace with:

- Server-enforced RBAC and tenant isolation
- Realtime presence and messaging
- Concurrent document editing
- Offline task queue → server reconciliation
- Analytics with progress rings, range bars, and charts

## Screenshots

Captured from the running local application:

### Landing

![SyncSpace landing page](docs/screenshots/01-landing.png)

### Login

![SyncSpace login](docs/screenshots/02-login.png)

### Workspace dashboard

![SyncSpace dashboard with charts](docs/screenshots/03-dashboard.png)

### Analytics

![SyncSpace analytics charts](docs/screenshots/04-analytics.png)

### Projects

![SyncSpace projects](docs/screenshots/05-projects.png)

### Messages

![SyncSpace realtime messages](docs/screenshots/06-messages.png)

### Kanban board

![SyncSpace Kanban board](docs/screenshots/07-kanban.png)

## Main features

- Authentication with email verification, password reset, refresh-token rotation, and sessions
- Organizations, workspaces, invitations, and RBAC (`OWNER`, `ADMIN`, `MANAGER`, `MEMBER`, `GUEST`)
- Projects, tasks, Kanban drag-and-drop, comments, labels, progress tracking
- Realtime presence, channels, typing indicators, and live updates (Socket.IO)
- Collaborative rich-text documents (TipTap + Yjs)
- Notifications, file uploads, permission-aware search, activity logs
- Workflow automation (triggers, conditions, actions, history)
- Offline-aware task sync (IndexedDB → `/sync/push`)
- Analytics dashboard with glass UI, rings, range progress, donut and bar charts

## Technology stack

| Layer | Technologies |
|-------|--------------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS, TanStack Query, Zustand, TipTap, Yjs, Socket.IO client |
| Backend | NestJS, Prisma, PostgreSQL, Redis, BullMQ, Socket.IO |
| Collaboration | Dedicated Yjs WebSocket service |
| Tooling | pnpm workspaces, Docker Compose, GitHub Actions |

## Architecture

```text
┌──────────────┐     REST / Socket.IO     ┌────────────────┐
│  Next.js Web │ ◄──────────────────────► │  NestJS API    │
└──────┬───────┘                          │  + Realtime    │
       │ Yjs WebSocket                    └───────┬────────┘
       ▼                                          │
┌──────────────────┐                      ┌───────┴───────┐
│ Collaboration    │                      │ Postgres+Redis│
│ (Yjs persistence)│                      └───────────────┘
└──────────────────┘
```

More detail: [docs/architecture/overview.md](docs/architecture/overview.md) · [docs/database/erd.md](docs/database/erd.md) · [docs/api/overview.md](docs/api/overview.md)

## Repository structure

```text
syncspace/
├── apps/api                 NestJS API + Prisma
├── apps/web                 Next.js frontend
├── apps/collaboration       Yjs collaboration server
├── packages/{types,validation,shared,config}
├── docs/                    Architecture, security, QA, screenshots
├── infrastructure/          Smoke scripts and ops helpers
├── docker-compose.yml
├── .github/workflows/ci.yml
└── README.md
```

## Prerequisites

- Node.js **20+**
- pnpm **9+**
- Docker Desktop (Postgres + Redis)

## Quick start

```bash
cp .env.example .env
docker compose up -d postgres redis
pnpm install
pnpm run -r --filter=./packages/* build
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

Run the three apps (separate terminals):

```bash
pnpm dev:api
pnpm dev:collab
pnpm dev:web
```

| Service | URL |
|---------|-----|
| Web | http://localhost:3000 |
| API | http://localhost:4000/api/v1 (`/docs` Swagger) |
| Collaboration | ws://localhost:4001 |
| Postgres | `localhost:5435` |
| Redis | `localhost:6381` |

> Host ports `5435` / `6381` are remapped in `docker-compose.yml` to avoid common local conflicts with `5432` / `6379`.

## Demo accounts (after seed)

| Email | Password | Role |
|-------|----------|------|
| `alice@syncspace.dev` | `Password123!` | Workspace owner |
| `bob@syncspace.dev` | `Password123!` | Workspace member |

Use these only in local/demo environments.

### Richer demo dataset (optional)

After `pnpm db:seed` and with the API running, load a showcase project (Customer Portal Redesign), multi-status Kanban tasks, documents, channel messages, and a sample workflow:

```powershell
powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\seed-demo-data.ps1
```

Expect `seed_demo_data=done` when finished. The script is idempotent for project/task titles and recalculates project progress.

## Environment configuration

See [`.env.example`](./.env.example) for every variable.

Important secrets to replace before any shared deployment:

- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `DATABASE_URL`
- `REDIS_URL`
- S3 credentials when `STORAGE_DRIVER=s3`

Never commit `.env`, `apps/*/.env`, or `apps/web/.env.local`.

## Development commands

```bash
pnpm --filter @syncspace/api test
pnpm --filter @syncspace/api typecheck
pnpm --filter @syncspace/web typecheck
pnpm --filter @syncspace/web lint
pnpm --filter @syncspace/api build
pnpm --filter @syncspace/web build
pnpm test:smoke
```

## Testing and QA notes

- Unit tests: Jest in `apps/api`
- API smoke: `infrastructure/scripts/audit-smoke.ps1` (tenant isolation, sync, upload, search)
- Reports: [docs/testing/qa-report.md](docs/testing/qa-report.md), [docs/testing/audit-report.md](docs/testing/audit-report.md), [docs/testing/release-audit-report.md](docs/testing/release-audit-report.md)

## Deployment outline

1. Provision managed Postgres + Redis
2. Set strong JWT secrets and production `CORS_ORIGINS`
3. Prefer `STORAGE_DRIVER=s3` (or durable mounted local storage)
4. Run `pnpm --filter @syncspace/api exec prisma migrate deploy`
5. Build and run `apps/api`, `apps/collaboration`, `apps/web`
6. Terminate TLS at the edge and enable SMTP for real email flows

## Security

See [SECURITY.md](SECURITY.md).

Highlights:

- bcrypt password hashing
- refresh-token rotation
- server-side RBAC and membership checks
- authenticated realtime rooms
- authorized file access

## Troubleshooting

| Issue | What to try |
|-------|-------------|
| Port already in use | Adjust compose host ports or stop conflicting Postgres/Redis |
| MinIO pull fails | Keep `STORAGE_DRIVER=local` |
| Email links missing | Configure SMTP or read logged tokens in API output |
| Web build conflict | Stop `next dev`, delete `apps/web/.next`, rebuild |
| Empty Kanban columns | Ensure API returns `{ columns }` and web is on the latest board normalizer |

## Roadmap

- SSO / SAML
- Stronger document version restore UI
- Horizontal Socket.IO scaling via Redis adapter
- Expanded Playwright multi-client E2E suite
- Advanced reporting exports

## Suggested GitHub topics

`collaborative-workspace` `realtime` `nestjs` `nextjs` `typescript` `prisma` `postgresql` `redis` `socket-io` `yjs` `tiptap` `kanban` `pnpm` `open-source`

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE).

**Copyright (c) 2026 Nol Chhonleang**

MIT is recommended as the default permissive license for this portfolio/open-source release. Confirm before publishing if your organization requires a different license.

## Author

**Nol Chhonleang**

- GitHub: [https://github.com/nolchhonleang](https://github.com/nolchhonleang)
