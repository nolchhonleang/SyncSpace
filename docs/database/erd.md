# Database ER Overview

Primary database: **PostgreSQL** via Prisma.

## Core relationships

```text
User 1─* Session
User 1─* Organization (owner)
Organization 1─* Workspace
Workspace 1─* WorkspaceMember *─1 User
Workspace 1─* WorkspaceInvitation
Workspace 1─* Project 1─* Task
Task *─* User (assignees)
Task *─* Label
Task 1─* Comment
Workspace 1─* Document 1─* DocumentVersion
Workspace 1─* Channel 1─* Message 1─* MessageReaction
User 1─* Notification
Workspace 1─* FileObject
Workspace 1─* Activity / AuditEvent
Workspace 1─* WorkflowDefinition 1─* WorkflowExecution
Workspace 1─* SyncRecord
```

## Notes

- Soft deletes on key resources (`deletedAt`)
- Unique membership constraints on workspace/project/channel members
- Indexed foreign keys for pagination and board queries
- Sync records include a client idempotency unique key
