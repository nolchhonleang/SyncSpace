import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { RedisService } from '../../redis/redis.service';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly redis: RedisService,
  ) {}

  async dashboard(workspaceId: string, userId: string) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const cacheKey = `analytics:dash:${workspaceId}`;
    const cached = await this.redis.getJson<Record<string, unknown>>(cacheKey);
    if (cached) return cached;

    const now = new Date();
    const in7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [
      totalProjects,
      activeTasks,
      completedTasks,
      overdueTasks,
      upcomingDeadlines,
      unreadNotifications,
      recentDocuments,
      recentMessages,
      recentActivity,
      memberCount,
      projects,
      statusGroups,
      priorityGroups,
    ] = await Promise.all([
      this.prisma.project.count({
        where: { workspaceId, deletedAt: null, archivedAt: null },
      }),
      this.prisma.task.count({
        where: {
          deletedAt: null,
          project: { workspaceId, deletedAt: null },
          status: { in: ['TODO', 'IN_PROGRESS', 'IN_REVIEW'] },
        },
      }),
      this.prisma.task.count({
        where: {
          deletedAt: null,
          project: { workspaceId, deletedAt: null },
          status: 'DONE',
        },
      }),
      this.prisma.task.count({
        where: {
          deletedAt: null,
          project: { workspaceId, deletedAt: null },
          dueDate: { lt: now },
          status: { notIn: ['DONE', 'CANCELLED'] },
        },
      }),
      this.prisma.task.findMany({
        where: {
          deletedAt: null,
          project: { workspaceId, deletedAt: null },
          dueDate: { gte: now, lte: in7 },
          status: { notIn: ['DONE', 'CANCELLED'] },
        },
        orderBy: { dueDate: 'asc' },
        take: 10,
        select: {
          id: true,
          title: true,
          dueDate: true,
          priority: true,
          status: true,
          project: { select: { id: true, name: true } },
        },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.document.findMany({
        where: { workspaceId, deletedAt: null },
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: { id: true, title: true, updatedAt: true },
      }),
      this.prisma.message.findMany({
        where: { deletedAt: null, channel: { workspaceId } },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: { select: { id: true, displayName: true } },
          channel: { select: { id: true, name: true } },
        },
      }),
      this.prisma.activity.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          actor: { select: { id: true, displayName: true, avatarUrl: true } },
        },
      }),
      this.prisma.workspaceMember.count({ where: { workspaceId } }),
      this.prisma.project.findMany({
        where: { workspaceId, deletedAt: null, archivedAt: null },
        select: { id: true, name: true, progress: true, color: true },
        orderBy: { updatedAt: 'desc' },
        take: 8,
      }),
      this.prisma.task.groupBy({
        by: ['status'],
        where: {
          deletedAt: null,
          project: { workspaceId, deletedAt: null },
        },
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['priority'],
        where: {
          deletedAt: null,
          project: { workspaceId, deletedAt: null },
          status: { notIn: ['DONE', 'CANCELLED'] },
        },
        _count: { _all: true },
      }),
    ]);

    const taskStatusBreakdown = statusGroups.map((row) => ({
      status: row.status,
      count: row._count._all,
    }));

    const taskPriorityBreakdown = priorityGroups.map((row) => ({
      priority: row.priority,
      count: row._count._all,
    }));

    const result = {
      totals: {
        projects: totalProjects,
        activeTasks,
        completedTasks,
        overdueTasks,
        members: memberCount,
        unreadNotifications,
      },
      upcomingDeadlines,
      recentDocuments,
      recentMessages,
      recentActivity,
      projectProgress: projects,
      taskStatusBreakdown,
      taskPriorityBreakdown,
      generatedAt: new Date().toISOString(),
    };

    await this.redis.setJson(cacheKey, result, 30);
    return result;
  }
}
