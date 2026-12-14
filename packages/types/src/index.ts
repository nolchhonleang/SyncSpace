/** Shared domain types for SyncSpace */

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MANAGER' | 'MEMBER' | 'GUEST';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type TaskStatus =
  | 'BACKLOG'
  | 'TODO'
  | 'IN_PROGRESS'
  | 'IN_REVIEW'
  | 'DONE'
  | 'CANCELLED';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'REVOKED';

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_UPDATED'
  | 'TASK_COMPLETED'
  | 'MENTION'
  | 'WORKSPACE_INVITE'
  | 'MESSAGE'
  | 'DOCUMENT_COLLAB'
  | 'WORKFLOW'
  | 'SYSTEM';

export type SyncStatus =
  | 'SAVED'
  | 'SAVING'
  | 'OFFLINE'
  | 'SYNCING'
  | 'SYNC_FAILED'
  | 'CONFLICT';

export type PresenceStatus = 'ONLINE' | 'AWAY' | 'OFFLINE';

export type ChannelType = 'WORKSPACE' | 'PROJECT' | 'DIRECT' | 'GROUP';

export type WorkflowTriggerType =
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'TASK_COMPLETED'
  | 'TASK_ASSIGNED'
  | 'MEMBER_JOINED'
  | 'DOCUMENT_UPDATED'
  | 'SCHEDULED';

export type WorkflowActionType =
  | 'NOTIFY_USER'
  | 'NOTIFY_ROLE'
  | 'UPDATE_TASK_STATUS'
  | 'ASSIGN_TASK'
  | 'UPDATE_PROJECT_PROGRESS'
  | 'SEND_MESSAGE';

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  timestamp: string;
  path: string;
  requestId?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  organizationId: string;
  role: WorkspaceRole;
}

export interface RealtimeEvent<T = unknown> {
  type: string;
  workspaceId?: string;
  payload: T;
  timestamp: string;
  actorId?: string;
  eventId: string;
}

export const WORKSPACE_PERMISSIONS = {
  OWNER: [
    'workspace:manage',
    'workspace:delete',
    'members:manage',
    'members:invite',
    'projects:manage',
    'tasks:manage',
    'documents:manage',
    'channels:manage',
    'files:manage',
    'workflows:manage',
    'settings:manage',
    'analytics:view',
    'audit:view',
  ],
  ADMIN: [
    'workspace:manage',
    'members:manage',
    'members:invite',
    'projects:manage',
    'tasks:manage',
    'documents:manage',
    'channels:manage',
    'files:manage',
    'workflows:manage',
    'settings:manage',
    'analytics:view',
    'audit:view',
  ],
  MANAGER: [
    'members:invite',
    'projects:manage',
    'tasks:manage',
    'documents:manage',
    'channels:manage',
    'files:manage',
    'analytics:view',
  ],
  MEMBER: [
    'projects:view',
    'tasks:manage',
    'documents:edit',
    'channels:participate',
    'files:upload',
  ],
  GUEST: ['projects:view', 'tasks:view', 'documents:view', 'channels:view', 'files:view'],
} as const;

export type Permission =
  (typeof WORKSPACE_PERMISSIONS)[WorkspaceRole][number] | string;
