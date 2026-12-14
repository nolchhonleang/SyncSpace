import { WORKSPACE_PERMISSIONS, type Permission, type WorkspaceRole } from '@syncspace/types';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export function hasPermission(role: WorkspaceRole, permission: Permission): boolean {
  const perms = WORKSPACE_PERMISSIONS[role] as readonly string[];
  if (perms.includes(permission)) return true;
  // hierarchical: OWNER/ADMIN cover manage variants
  if (permission.endsWith(':view')) {
    const manage = permission.replace(':view', ':manage');
    if (perms.includes(manage)) return true;
  }
  if (permission === 'documents:view' && (perms.includes('documents:edit') || perms.includes('documents:manage'))) {
    return true;
  }
  if (permission === 'tasks:view' && perms.includes('tasks:manage')) return true;
  if (permission === 'projects:view' && perms.includes('projects:manage')) return true;
  if (permission === 'channels:view' && (perms.includes('channels:participate') || perms.includes('channels:manage'))) {
    return true;
  }
  if (permission === 'files:view' && (perms.includes('files:upload') || perms.includes('files:manage'))) {
    return true;
  }
  if (permission === 'files:upload' && perms.includes('files:manage')) {
    return true;
  }
  if (permission === 'channels:participate' && perms.includes('channels:manage')) {
    return true;
  }
  if (permission === 'documents:edit' && perms.includes('documents:manage')) {
    return true;
  }
  return false;
}

export function roleRank(role: WorkspaceRole): number {
  const ranks: Record<WorkspaceRole, number> = {
    OWNER: 5,
    ADMIN: 4,
    MANAGER: 3,
    MEMBER: 2,
    GUEST: 1,
  };
  return ranks[role];
}

export function canAssignRole(actor: WorkspaceRole, target: WorkspaceRole): boolean {
  if (target === 'OWNER') return false;
  return roleRank(actor) > roleRank(target) || actor === 'OWNER';
}

export function paginate(page: number, pageSize: number) {
  const safePage = Math.max(1, page);
  const safeSize = Math.min(100, Math.max(1, pageSize));
  return {
    skip: (safePage - 1) * safeSize,
    take: safeSize,
    page: safePage,
    pageSize: safeSize,
  };
}

export function buildPaginatedResult<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
) {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const t = globalThis.setTimeout as (cb: () => void, ms: number) => unknown;
    t(() => resolve(), ms);
  });
}

export const TASK_STATUS_TRANSITIONS: Record<string, string[]> = {
  BACKLOG: ['TODO', 'CANCELLED'],
  TODO: ['BACKLOG', 'IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['TODO', 'IN_REVIEW', 'DONE', 'CANCELLED'],
  IN_REVIEW: ['IN_PROGRESS', 'DONE', 'TODO'],
  DONE: ['IN_REVIEW', 'TODO'],
  CANCELLED: ['BACKLOG', 'TODO'],
};

export function canTransitionTaskStatus(from: string, to: string): boolean {
  if (from === to) return true;
  return TASK_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
