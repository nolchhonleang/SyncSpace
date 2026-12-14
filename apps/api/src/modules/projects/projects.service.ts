import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { buildPaginatedResult, paginate } from '@syncspace/shared';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
  ) {}

  async create(
    workspaceId: string,
    userId: string,
    data: {
      name: string;
      description?: string;
      color?: string;
      startDate?: string | null;
      dueDate?: string | null;
    },
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const project = await this.prisma.project.create({
      data: {
        workspaceId,
        name: data.name,
        description: data.description,
        color: data.color ?? '#0F766E',
        ownerId: userId,
        startDate: data.startDate ? new Date(data.startDate) : null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        members: { create: { userId } },
      },
    });
    await this.prisma.activity.create({
      data: {
        workspaceId,
        actorId: userId,
        action: 'PROJECT_CREATED',
        resourceType: 'project',
        resourceId: project.id,
        summary: `Created project ${project.name}`,
      },
    });
    return project;
  }

  async list(workspaceId: string, userId: string, page = 1, pageSize = 20, search?: string) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const { skip, take } = paginate(page, pageSize);
    const where = {
      workspaceId,
      deletedAt: null,
      archivedAt: null,
      ...(search
        ? { name: { contains: search, mode: 'insensitive' as const } }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
        include: {
          owner: { select: { id: true, displayName: true, avatarUrl: true } },
          _count: { select: { tasks: true, members: true } },
        },
      }),
      this.prisma.project.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }

  async get(projectId: string, userId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
      include: {
        owner: { select: { id: true, displayName: true, avatarUrl: true } },
        members: {
          include: { user: { select: { id: true, displayName: true, avatarUrl: true } } },
        },
        _count: { select: { tasks: true } },
      },
    });
    if (!project) throw new NotFoundException('Project not found');
    await this.workspaces.assertMembership(project.workspaceId, userId);
    return project;
  }

  async update(
    projectId: string,
    userId: string,
    data: Partial<{
      name: string;
      description: string;
      color: string;
      startDate: string | null;
      dueDate: string | null;
      progress: number;
    }>,
  ) {
    const project = await this.get(projectId, userId);
    return this.prisma.project.update({
      where: { id: project.id },
      data: {
        name: data.name,
        description: data.description,
        color: data.color,
        progress: data.progress,
        startDate: data.startDate === undefined ? undefined : data.startDate ? new Date(data.startDate) : null,
        dueDate: data.dueDate === undefined ? undefined : data.dueDate ? new Date(data.dueDate) : null,
      },
    });
  }

  async archive(projectId: string, userId: string) {
    const project = await this.get(projectId, userId);
    return this.prisma.project.update({
      where: { id: project.id },
      data: { archivedAt: new Date() },
    });
  }

  async recalculateProgress(projectId: string) {
    const tasks = await this.prisma.task.findMany({
      where: { projectId, deletedAt: null, parentId: null },
      select: { status: true },
    });
    if (!tasks.length) {
      await this.prisma.project.update({ where: { id: projectId }, data: { progress: 0 } });
      return 0;
    }
    const done = tasks.filter((t) => t.status === 'DONE').length;
    const progress = Math.round((done / tasks.length) * 100);
    await this.prisma.project.update({ where: { id: projectId }, data: { progress } });
    return progress;
  }
}
