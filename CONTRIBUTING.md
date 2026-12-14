# Contributing to SyncSpace

Thank you for contributing. SyncSpace is maintained by **Nol Chhonleang**.

## Development setup

1. Install **Node.js 20+** and **pnpm 9+**.
2. Install **Docker Desktop** (Postgres + Redis).
3. Copy environment templates:

```bash
cp .env.example .env
```

4. Start infrastructure and install dependencies:

```bash
docker compose up -d postgres redis
pnpm install
pnpm run -r --filter=./packages/* build
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

5. Run the apps in three terminals:

```bash
pnpm dev:api
pnpm dev:collab
pnpm dev:web
```

- Web: http://localhost:3000  
- API: http://localhost:4000/api/v1 (`/docs` for Swagger)  
- Collaboration: ws://localhost:4001  

## Coding guidelines

- Prefer TypeScript strict typing.
- Keep domain modules cohesive (`auth`, `workspaces`, `tasks`, …).
- Enforce authorization on the server; never rely on UI-only checks.
- Do not commit secrets, `.env` files, uploads, or local databases.
- Add or update tests when changing behavior.

## Checks before opening a PR

```bash
pnpm --filter @syncspace/api test
pnpm --filter @syncspace/api typecheck
pnpm --filter @syncspace/web typecheck
pnpm --filter @syncspace/web lint
pnpm --filter @syncspace/api build
pnpm --filter @syncspace/web build
pnpm test:smoke
```

## Pull request expectations

- Keep changes focused and described clearly.
- Include test notes (what you ran and the result).
- Update docs/screenshots when user-facing behavior changes.

## Security reports

Do not open public issues for vulnerabilities. Follow [SECURITY.md](SECURITY.md).
