# SyncSpace Engineering Audit Report

Date: 2026-12-14  
Scope: Full local stack inspection, smoke API tests, browser interaction, defect fixes, UX hardening.

## Executive summary

SyncSpace was audited as a running monorepo (Next.js web, NestJS API, Yjs collab, Postgres, Redis). Critical functional defects in notifications routing, file upload authorization, permission hierarchy, sync versioning, and search response parsing were **fixed and retested**. Product UX was improved with toasts, connection status, grouped navigation, dashboard quick actions, and empty-state CTAs. The system is **usable for demos and portfolio presentation** with honest gaps remaining in full multi-client Yjs automation and Playwright CI coverage.

## Original project condition

Working scaffolded product with real modules, seed users, and Dockerized Postgres/Redis. Host port conflicts required remaps (5435/6381). MinIO unavailable → local storage. Several “looks wired” UI paths had real bugs (search empty, upload 403, sync INT4 overflow).

## Architecture assessment

| Layer | Assessment |
|-------|------------|
| Frontend | Next.js 15.1.6 App Router, TanStack Query, Zustand, TipTap/Yjs |
| Backend | NestJS modular REST + Socket.IO `/realtime` |
| Data | Prisma + PostgreSQL with tenant-scoped resources |
| Realtime | Socket.IO presence/messages; dedicated collab WS `:4001` |
| Offline | IndexedDB queue → `/sync/push` |
| Verdict | Coherent monorepo; appropriate separation for MVP+ |

## Pages and modules inspected

**Public:** `/`, `/features`, `/pricing`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`  
**App:** dashboard, projects (+ board), calendar, messages, documents, files, workflows, members, activity, analytics, search, notifications, settings, profile  

**API modules:** auth, users, orgs, workspaces, projects, tasks, messages, documents, notifications, files, search, activity, analytics, workflows, sync, health, realtime  

## Functional / API / DB / realtime / offline

| Area | Status |
|------|--------|
| Frontend runs | PASSED |
| Backend runs | PASSED (`GET /api/v1/health` database+redis ok) |
| Migrations / seed | PASSED |
| Login | PASSED |
| Tenant isolation | PASSED (bob → Alice private WS **404**) |
| File upload | FIXED AND RETESTED (201) |
| Sync push | FIXED AND RETESTED (SYNCED) |
| Notifications mark-all | FIXED AND RETESTED |
| Search UI | FIXED AND RETESTED |
| Messaging (browser) | PASSED (earlier audit messages) |
| Collaborative editing multi-client | NOT TESTED (this report window) |
| Offline IndexedDB end-to-end UI | PARTIAL (API sync verified; browser offline toggle not re-run) |

## Issues discovered → fixed

1. **Notifications `read-all` shadowed by `:id/read`** — High — reorder routes — FIXED AND RETESTED  
2. **File upload 403 / OWNER missing `files:upload` hierarchy** — High — authorize after multer + shared permission map — FIXED AND RETESTED  
3. **Sync `serverVersion` ms overflow INT4 + null entityId** — High — seconds + validation — FIXED AND RETESTED  
4. **Search frontend expected flat hits** — High — flatten grouped results — FIXED AND RETESTED  
5. **Project create silent errors** — Medium — createError + toasts — FIXED AND RETESTED  
6. **Seed project progress stuck at 0** — Medium — seed recalc — FIXED earlier  
7. **JWT lastActive write thrash** — Low — 60s throttle — FIXED earlier  
8. **Sidebar not sticky / nav IA flat** — Low/Medium — sticky + grouped nav — IMPROVED AND VERIFIED  

## Unresolved / needs attention

- Duplicate audit projects in seed workspace (test data)  
- Full Playwright lifecycle suite  
- Multi-browser Safari  
- Authorized remote staging security pass  
- Advanced workflow designer UX  

## Automated tests & builds

- Unit: **3 passed** (`auth.service.spec` / shared utils)  
- Smoke: `infrastructure/scripts/audit-smoke.ps1` PASSED  
- Web production build: PASSED earlier in session; not re-run after final UX commits  
- Route HTTP checks: public + authenticated page shells **200**

## Deployment readiness

**Demo / portfolio ready** with documented env remaps and local storage fallback.  
**Production readiness:** NEEDS ATTENTION — require SMTP, object storage, hardened secrets, HTTPS staging validation, expanded E2E, and ops runbooks.

See also: [product-transformation-report.md](./product-transformation-report.md), [qa-report.md](./qa-report.md).
