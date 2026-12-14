'use client';

import { api } from './client';
import type { AuthTokens, PublicUser, PaginatedResult, TaskStatus } from '@syncspace/types';

export type AuthResponse = AuthTokens & { user: PublicUser };

export type WorkspaceListItem = {
  id: string;
  name: string;
  slug: string;
  role: string;
  description?: string | null;
  organizationId?: string;
  organization?: { id: string; name: string; slug: string };
  memberCount?: number;
  projectCount?: number;
};

export type DashboardAnalytics = {
  totals: {
    projects: number;
    activeTasks: number;
    completedTasks: number;
    overdueTasks: number;
    members: number;
    unreadNotifications: number;
  };
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    dueDate: string;
    priority: string;
    status: string;
    project: { id: string; name: string };
  }>;
  recentDocuments: Array<{ id: string; title: string; updatedAt: string }>;
  recentMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    author: { id: string; displayName: string };
    channel: { id: string; name: string };
  }>;
  recentActivity: Array<{
    id: string;
    type: string;
    summary?: string;
    entityType?: string;
    entityId?: string;
    createdAt: string;
    actor?: { id: string; displayName: string; avatarUrl?: string | null };
  }>;
  projectProgress: Array<{ id: string; name: string; progress: number; color: string }>;
  taskStatusBreakdown?: Array<{ status: string; count: number }>;
  taskPriorityBreakdown?: Array<{ priority: string; count: number }>;
  generatedAt: string;
};

export type BoardColumn = {
  status: TaskStatus;
  tasks: TaskCard[];
};

export type TaskCard = {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: string;
  position: number;
  dueDate?: string | null;
  projectId: string;
  assignees?: Array<{ user: { id: string; displayName: string; avatarUrl?: string | null } }>;
  labels?: Array<{ label: { id: string; name: string; color: string } }>;
};

export const authApi = {
  register: (body: { email: string; password: string; displayName: string }) =>
    api.post<{ message: string; user: PublicUser }>('/auth/register', body, { auth: false }),
  login: (body: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', body, { auth: false }),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),
  me: () => api.get<PublicUser>('/auth/me'),
  verifyEmail: (token: string) =>
    api.post('/auth/verify-email', { token }, { auth: false }),
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }, { auth: false }),
  resetPassword: (body: { token: string; password: string }) =>
    api.post('/auth/reset-password', body, { auth: false }),
  sessions: () => api.get('/auth/sessions'),
};

export const usersApi = {
  me: () => api.get('/users/me'),
  updateMe: (body: { displayName?: string; bio?: string | null; timezone?: string }) =>
    api.patch('/users/me', body),
};

export const orgsApi = {
  list: () => api.get('/organizations'),
  create: (body: { name: string; slug?: string }) => api.post('/organizations', body),
  get: (id: string) => api.get(`/organizations/${id}`),
};

type RawWorkspaceMembership = {
  role: string;
  workspace: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
    organizationId: string;
    organization?: { id: string; name: string; slug: string };
    _count?: { members?: number; projects?: number };
  };
};

export const workspacesApi = {
  list: async () => {
    const raw = await api.get<RawWorkspaceMembership[]>('/workspaces');
    return raw.map((item) => ({
      id: item.workspace.id,
      name: item.workspace.name,
      slug: item.workspace.slug,
      role: item.role,
      description: item.workspace.description,
      organizationId: item.workspace.organizationId,
      organization: item.workspace.organization,
      memberCount: item.workspace._count?.members,
      projectCount: item.workspace._count?.projects,
    })) satisfies WorkspaceListItem[];
  },
  get: (workspaceId: string) => api.get(`/workspaces/${workspaceId}`),
  create: (body: {
    organizationId: string;
    name: string;
    slug?: string;
    description?: string;
    visibility?: 'PRIVATE' | 'INTERNAL';
  }) => api.post('/workspaces', body),
  update: (workspaceId: string, body: Record<string, unknown>) =>
    api.patch(`/workspaces/${workspaceId}`, body),
  members: (workspaceId: string) => api.get(`/workspaces/${workspaceId}/members`),
  invite: (
    workspaceId: string,
    body: { email: string; role?: string; message?: string },
  ) => api.post(`/workspaces/${workspaceId}/invitations`, body),
  updateMemberRole: (workspaceId: string, memberUserId: string, role: string) =>
    api.patch(`/workspaces/${workspaceId}/members/${memberUserId}`, { role }),
  removeMember: (workspaceId: string, memberUserId: string) =>
    api.delete(`/workspaces/${workspaceId}/members/${memberUserId}`),
};

export const projectsApi = {
  list: (workspaceId: string, params?: Record<string, string | number>) => {
    const q = new URLSearchParams({ workspaceId, ...Object.fromEntries(
      Object.entries(params ?? {}).map(([k, v]) => [k, String(v)]),
    ) });
    return api.get(`/projects?${q.toString()}`);
  },
  get: (id: string) => api.get(`/projects/${id}`),
  create: (body: {
    workspaceId: string;
    name: string;
    description?: string;
    color?: string;
  }) => api.post('/projects', body),
  update: (id: string, body: Record<string, unknown>) => api.patch(`/projects/${id}`, body),
  archive: (id: string) => api.post(`/projects/${id}/archive`),
};

export const tasksApi = {
  board: (projectId: string) =>
    api.get<
      | BoardColumn[]
      | Record<string, TaskCard[]>
      | { columns: Record<string, TaskCard[]>; tasks?: TaskCard[] }
    >(`/tasks/board/${projectId}`),
  list: (projectId: string, params?: Record<string, string>) => {
    const q = new URLSearchParams({ projectId, ...params });
    return api.get(`/tasks?${q.toString()}`);
  },
  mine: (workspaceId: string) => api.get(`/tasks/mine?workspaceId=${workspaceId}`),
  get: (id: string) => api.get(`/tasks/${id}`),
  create: (body: Record<string, unknown>) => api.post('/tasks', body),
  update: (id: string, body: Record<string, unknown>) => api.patch(`/tasks/${id}`, body),
  reorder: (body: {
    projectId: string;
    updates: Array<{ id: string; status: TaskStatus; position: number }>;
  }) => api.post('/tasks/reorder', body),
  comment: (id: string, body: { body: string; parentId?: string }) =>
    api.post(`/tasks/${id}/comments`, body),
};

export const messagesApi = {
  channels: (workspaceId: string) =>
    api.get(`/messages/channels?workspaceId=${workspaceId}`),
  createChannel: (body: Record<string, unknown>) => api.post('/messages/channels', body),
  createDm: (body: { workspaceId: string; participantIds: string[] }) =>
    api.post('/messages/dm', body),
  list: (channelId: string, page = 1) =>
    api.get(`/messages/channels/${channelId}?page=${page}&pageSize=50`),
  send: (channelId: string, body: { content: string; parentId?: string }) =>
    api.post(`/messages/channels/${channelId}`, body),
  markRead: (channelId: string) => api.post(`/messages/channels/${channelId}/read`),
};

export const documentsApi = {
  list: (workspaceId: string) =>
    api.get(`/documents?workspaceId=${workspaceId}`),
  get: (id: string) => api.get(`/documents/${id}`),
  create: (body: { workspaceId: string; title: string; projectId?: string }) =>
    api.post('/documents', body),
  rename: (id: string, title: string) => api.patch(`/documents/${id}`, { title }),
  saveState: (
    id: string,
    body: { yjsStateBase64: string; plainText?: string; createVersion?: boolean },
  ) => api.post(`/documents/${id}/state`, body),
  remove: (id: string) => api.delete(`/documents/${id}`),
};

export const notificationsApi = {
  list: (page = 1) => api.get(`/notifications?page=${page}`),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  preferences: () => api.get('/notifications/preferences'),
  updatePreferences: (body: Record<string, boolean>) =>
    api.patch('/notifications/preferences', body),
};

export const analyticsApi = {
  dashboard: (workspaceId: string) =>
    api.get<DashboardAnalytics>(`/analytics/dashboard?workspaceId=${workspaceId}`),
};

export const searchApi = {
  search: (workspaceId: string, q: string, types?: string) => {
    const params = new URLSearchParams({ workspaceId, q });
    if (types) params.set('types', types);
    return api.get(`/search?${params.toString()}`);
  },
};

export const filesApi = {
  list: (workspaceId: string, page = 1) =>
    api.get(`/files?workspaceId=${workspaceId}&page=${page}`),
  upload: (formData: FormData) => api.upload('/files/upload', formData),
  download: (id: string) => api.get<{ url: string }>(`/files/${id}/download`),
  rename: (id: string, fileName: string) => api.patch(`/files/${id}`, { fileName }),
  remove: (id: string) => api.delete(`/files/${id}`),
};

export const workflowsApi = {
  list: (workspaceId: string) =>
    api.get(`/workflows?workspaceId=${workspaceId}`),
  create: (body: Record<string, unknown>) => api.post('/workflows', body),
  update: (id: string, body: Record<string, unknown>) => api.patch(`/workflows/${id}`, body),
  executions: (id: string) => api.get(`/workflows/${id}/executions`),
};

export const activityApi = {
  list: (workspaceId: string, page = 1) =>
    api.get(`/activity?workspaceId=${workspaceId}&page=${page}`),
  audit: (workspaceId: string, page = 1) =>
    api.get(`/activity/audit?workspaceId=${workspaceId}&page=${page}`),
};

export const syncApi = {
  push: (body: {
    workspaceId: string;
    operations: Array<{
      clientId: string;
      entityType: string;
      entityId: string;
      operation: string;
      payload: Record<string, unknown>;
      clientUpdatedAt?: string;
    }>;
  }) => api.post('/sync/push', body),
  pending: (workspaceId: string) =>
    api.get(`/sync/pending?workspaceId=${workspaceId}`),
};

export type { PaginatedResult };
