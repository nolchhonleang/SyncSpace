# Security Policy

## Maintainer

Security reports for SyncSpace should be directed to the project author **Nol Chhonleang**.

## Supported versions

Security fixes target the latest `main` / `master` branch.

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Include:

- Affected component (API, web, collaboration, Docker)
- Reproduction steps
- Impact assessment
- Whether proof-of-concept code exists

We aim to acknowledge responsible reports within **72 hours**.

## Security controls in this project

- Passwords hashed with bcrypt
- JWT access tokens + rotating refresh tokens
- Server-side workspace membership checks and RBAC
- Authenticated Socket.IO / Yjs collaboration sessions
- File access behind authorization (no permanent public private-file URLs)
- Environment secrets excluded via `.gitignore`
- Optional SMTP; local/dev may log verification tokens intentionally

## Production hardening checklist

- Replace all placeholder `JWT_*` secrets
- Enable HTTPS / `COOKIE_SECURE=true`
- Restrict `CORS_ORIGINS`
- Prefer S3-compatible storage over local disk
- Configure SMTP for verification and password reset
- Put rate limiting / WAF at the edge
- Run `pnpm audit` and keep dependencies updated

## Known limitations

- Local development may log email tokens when SMTP is disabled
- Default storage driver may be local filesystem
- In-app throttling should be paired with edge rate limits
- Collaborative Yjs persistence should be backed by durable storage in production
