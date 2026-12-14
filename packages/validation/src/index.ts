import { z } from 'zod';

export const emailSchema = z.string().email().max(255).transform((v) => v.toLowerCase().trim());

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().min(2).max(80).trim(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: passwordSchema,
});

export const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(80).trim().optional(),
  bio: z.string().max(500).optional().nullable(),
  timezone: z.string().max(64).optional(),
});

export const createOrganizationSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens')
    .optional(),
});

export const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  description: z.string().max(500).optional(),
  visibility: z.enum(['PRIVATE', 'INTERNAL']).default('PRIVATE'),
});

export const inviteMemberSchema = z.object({
  email: emailSchema,
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER', 'GUEST']).default('MEMBER'),
  message: z.string().max(500).optional(),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER', 'GUEST']),
});

export const createProjectSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  description: z.string().max(2000).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  startDate: z.string().datetime().optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1).max(300).trim(),
  description: z.string().max(10000).optional(),
  status: z
    .enum(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'CANCELLED'])
    .default('TODO'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  assigneeIds: z.array(z.string().uuid()).optional(),
  labelIds: z.array(z.string().uuid()).optional(),
  startDate: z.string().datetime().optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  position: z.number().int().optional(),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  projectId: z.string().uuid().optional(),
});

export const reorderTasksSchema = z.object({
  updates: z.array(
    z.object({
      id: z.string().uuid(),
      status: z.enum(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'CANCELLED']),
      position: z.number().int().min(0),
    }),
  ),
});

export const createDocumentSchema = z.object({
  title: z.string().min(1).max(200).trim(),
  projectId: z.string().uuid().optional().nullable(),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(8000),
  channelId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
});

export const createChannelSchema = z.object({
  name: z.string().min(1).max(80).trim(),
  type: z.enum(['WORKSPACE', 'PROJECT', 'GROUP']).default('WORKSPACE'),
  projectId: z.string().uuid().optional().nullable(),
  memberIds: z.array(z.string().uuid()).optional(),
});

export const createDmSchema = z.object({
  participantIds: z.array(z.string().uuid()).min(1).max(20),
});

export const createCommentSchema = z.object({
  body: z.string().min(1).max(5000),
  parentId: z.string().uuid().optional().nullable(),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  enabled: z.boolean().default(true),
  triggerType: z.enum([
    'TASK_CREATED',
    'TASK_UPDATED',
    'TASK_COMPLETED',
    'TASK_ASSIGNED',
    'MEMBER_JOINED',
    'DOCUMENT_UPDATED',
    'SCHEDULED',
  ]),
  conditions: z.record(z.unknown()).default({}),
  actions: z
    .array(
      z.object({
        type: z.enum([
          'NOTIFY_USER',
          'NOTIFY_ROLE',
          'UPDATE_TASK_STATUS',
          'ASSIGN_TASK',
          'UPDATE_PROJECT_PROGRESS',
          'SEND_MESSAGE',
        ]),
        config: z.record(z.unknown()),
      }),
    )
    .min(1),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  sortBy: z.string().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const searchSchema = paginationSchema.extend({
  q: z.string().min(1).max(200),
  types: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((s) => s.trim()) : undefined)),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
