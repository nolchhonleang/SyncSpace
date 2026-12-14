# Security Overview

## Controls implemented

- bcrypt password hashing
- JWT access tokens + rotating refresh tokens hashed at rest
- Global JWT guard with `@Public()` escape hatch
- Server-side RBAC (`WorkspacePermissionGuard` + permission matrix)
- Tenant isolation via membership checks
- Validation pipes / DTO validation
- Helmet security headers
- CORS allowlist
- Throttling on auth endpoints
- File mime/size validation and non-public download URLs
- Audit logging without secrets
- WebSocket JWT authentication and authorized room joins

## Honest limitations

- Edge WAF / IP bans should be added in production
- Refresh tokens in localStorage are XSS-sensitive; prefer httpOnly cookies for hardened deployments
- Local storage driver is for development when S3 is unavailable
- Email verification depends on SMTP configuration
