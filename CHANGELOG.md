# Changelog

All notable changes to SyncSpace are documented in this file.

## 1.0.0 — 2026-12-14

### Added

- NestJS API with auth, organizations, workspaces, RBAC, projects, tasks, messaging, documents, notifications, files, search, workflows, analytics, and offline sync
- Socket.IO realtime gateway for presence, messaging, and workspace events
- Yjs collaboration server with JWT-authenticated rooms
- Next.js web app with marketing pages and authenticated workspace UI
- Liquid-glass design system, progress rings, range bars, donut/bar analytics charts
- Prisma schema, PostgreSQL migrations, and demo seed data
- Docker Compose for Postgres and Redis
- GitHub Actions CI workflow
- Documentation under `docs/` plus release screenshots under `docs/screenshots/`

### Security

- Server-side permission hierarchy for files/documents/channels
- Tenant isolation verified via smoke tests
- Sync push validation and INT4-safe versioning
- Secrets kept out of Git via `.gitignore` and `.env.example`

### Fixed

- Notifications `read-all` route ordering
- File upload authorization for workspace owners
- Search UI parsing of grouped API results
- Next.js lint configuration for non-interactive CI
- Kanban board empty state when API returns `{ columns, tasks }`
- Project progress not recalculated on task create (stale 0% bars)

### Demo tooling

- `infrastructure/scripts/seed-demo-data.ps1` — richer portal project, tasks, docs, messages, workflow seed
- `infrastructure/scripts/audit-smoke.ps1` — API smoke for isolation, sync, upload, search
