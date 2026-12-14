import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TaskPriority, TaskStatus } from '@prisma/client';
import { canTransitionTaskStatus, buildPaginatedResult, paginate } from '@syncspace/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { ProjectsService } from '../projects/projects.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { WorkflowsService } from '../workflows/workflows.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly projects: ProjectsService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
    private readonly workflows: WorkflowsService,
  ) {}

  private taskInclude = {
    assignees: {
      include: { user: { select: { id: true, displayName: true, avatarUrl: true } } },
    },
    labels: { include: { label: true } },
    creator: { select: { id: true, displayName: true, avatarUrl: true } },
    _count: { select: { subtasks: true, comments: true } },
  };

  async create(
    projectId: string,
    userId: string,
    data: {
      title: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assigneeIds?: string[];
      labelIds?: string[];
      startDate?: string | null;
      dueDate?: string | null;
      parentId?: string | null;
      position?: number;
    },
  ) {
    const project = await this.projects.get(projectId, userId);
    const maxPos = await this.prisma.task.aggregate({
      where: {
        projectId,
        status: data.status ?? 'TODO',
        deletedAt: null,
        parentId: data.parentId ?? null,
      },
      _max: { position: true },
    });

    const task = await this.prisma.task.create({
      data: {
        projectId,
        creatorId: userId,
        title: data.title,
        description: data.description,
        status: data.status ?? 'TODO',
        priority: data.priority ?? 'MEDIUM',
        parentId: data.parentId ?? null,
        position: data.position ?? (maxPos._max.position ?? 0) + 1,
        startDate: data.startDate ? new Date(data.startDate) : null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        assignees: data.assigneeIds?.length
          ? { create: data.assigneeIds.map((id) => ({ userId: id })) }
          : undefined,
        labels: data.labelIds?.length
          ? { create: data.labelIds.map((id) => ({ labelId: id })) }
          : undefined,
      },
      include: this.taskInclude,
    });

    await this.prisma.activity.create({
      data: {
        workspaceId: project.workspaceId,
        actorId: userId,
        action: 'TASK_CREATED',
        resourceType: 'task',
        resourceId: task.id,
        summary: `Created task ${task.title}`,
      },
    });

    if (data.assigneeIds?.length) {
      await this.notifications.notifyMany(
        data.assigneeIds.filter((id) => id !== userId),
        {
          workspaceId: project.workspaceId,
          type: 'TASK_ASSIGNED',
          title: 'Task assigned',
          body: `You were assigned to "${task.title}"`,
          data: { taskId: task.id, projectId },
        },
      );
    }

    await this.projects.recalculateProgress(projectId);
    this.realtime.emitToWorkspace(project.workspaceId, 'task:created', { task });
    await this.workflows.handleTrigger(project.workspaceId, 'TASK_CREATED', {
      task,
      projectId,
    });
    if (data.priority === 'URGENT') {
      await this.workflows.handleTrigger(project.workspaceId, 'TASK_CREATED', {
        task,
        projectId,
        urgent: true,
      });
    }

    return task;
  }

  async list(
    projectId: string,
    userId: string,
    query: {
      page?: number;
      pageSize?: number;
      status?: TaskStatus;
      assigneeId?: string;
      search?: string;
    },
  ) {
    await this.projects.get(projectId, userId);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const { skip, take } = paginate(page, pageSize);
    const where = {
      projectId,
      deletedAt: null,
      parentId: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.assigneeId
        ? { assignees: { some: { userId: query.assigneeId } } }
        : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        skip,
        take,
        orderBy: [{ status: 'asc' }, { position: 'asc' }],
        include: this.taskInclude,
      }),
      this.prisma.task.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }

  async board(projectId: string, userId: string) {
    await this.projects.get(projectId, userId);
    const tasks = await this.prisma.task.findMany({
      where: { projectId, deletedAt: null, parentId: null },
      orderBy: { position: 'asc' },
      include: this.taskInclude,
    });
    const columns: Record<string, typeof tasks> = {
      BACKLOG: [],
      TODO: [],
      IN_PROGRESS: [],
      IN_REVIEW: [],
      DONE: [],
      CANCELLED: [],
    };
    for (const task of tasks) {
      columns[task.status].push(task);
    }
    return { columns, tasks };
  }

  async get(taskId: string, userId: string) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, deletedAt: null },
      include: {
        ...this.taskInclude,
        project: true,
        subtasks: {
          where: { deletedAt: null },
          orderBy: { position: 'asc' },
          include: this.taskInclude,
        },
        comments: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          include: {
            author: { select: { id: true, displayName: true, avatarUrl: true } },
          },
        },
        attachments: { where: { deletedAt: null } },
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.workspaces.assertMembership(task.project.workspaceId, userId);
    return task;
  }

  async update(
    taskId: string,
    userId: string,
    data: Partial<{
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      startDate: string | null;
      dueDate: string | null;
      assigneeIds: string[];
      position: number;
    }>,
  ) {
    const existing = await this.get(taskId, userId);
    if (data.status && !canTransitionTaskStatus(existing.status, data.status)) {
      throw new BadRequestException(`Invalid status transition ${existing.status} -> ${data.status}`);
    }

    const task = await this.prisma.$transaction(async (tx) => {
      if (data.assigneeIds) {
        await tx.taskAssignee.deleteMany({ where: { taskId } });
        if (data.assigneeIds.length) {
          await tx.taskAssignee.createMany({
            data: data.assigneeIds.map((id) => ({ taskId, userId: id })),
          });
        }
      }
      return tx.task.update({
        where: { id: taskId },
        data: {
          title: data.title,
          description: data.description,
          status: data.status,
          priority: data.priority,
          position: data.position,
          startDate:
            data.startDate === undefined
              ? undefined
              : data.startDate
                ? new Date(data.startDate)
                : null,
          dueDate:
            data.dueDate === undefined
              ? undefined
              : data.dueDate
                ? new Date(data.dueDate)
                : null,
          completedAt: data.status === 'DONE' ? new Date() : data.status ? null : undefined,
        },
        include: this.taskInclude,
      });
    });

    await this.projects.recalculateProgress(existing.projectId);
    this.realtime.emitToWorkspace(existing.project.workspaceId, 'task:updated', { task });

    if (data.status === 'DONE' && existing.status !== 'DONE') {
      await this.workflows.handleTrigger(existing.project.workspaceId, 'TASK_COMPLETED', {
        task,
        projectId: existing.projectId,
      });
    } else {
      await this.workflows.handleTrigger(existing.project.workspaceId, 'TASK_UPDATED', {
        task,
        projectId: existing.projectId,
      });
    }

    return task;
  }

  async reorder(
    projectId: string,
    userId: string,
    updates: Array<{ id: string; status: TaskStatus; position: number }>,
  ) {
    const project = await this.projects.get(projectId, userId);
    await this.prisma.$transaction(
      updates.map((u) =>
        this.prisma.task.update({
          where: { id: u.id },
          data: {
            status: u.status,
            position: u.position,
            completedAt: u.status === 'DONE' ? new Date() : null,
          },
        }),
      ),
    );
    await this.projects.recalculateProgress(projectId);
    const board = await this.board(projectId, userId);
    this.realtime.emitToWorkspace(project.workspaceId, 'task:updated', { board, projectId });
    return board;
  }

  async myTasks(workspaceId: string, userId: string) {
    await this.workspaces.assertMembership(workspaceId, userId);
    return this.prisma.task.findMany({
      where: {
        deletedAt: null,
        project: { workspaceId, deletedAt: null },
        assignees: { some: { userId } },
        status: { notIn: ['DONE', 'CANCELLED'] },
      },
      include: {
        ...this.taskInclude,
        project: { select: { id: true, name: true, color: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
      take: 100,
    });
  }

  async addComment(taskId: string, userId: string, body: string, parentId?: string) {
    const task = await this.get(taskId, userId);
    const comment = await this.prisma.comment.create({
      data: { taskId, authorId: userId, body, parentId },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
      },
    });
    this.realtime.emitToWorkspace(task.project.workspaceId, 'comment:new', {
      comment,
      taskId,
    });
    return comment;
  }
}
