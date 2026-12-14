import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { buildPaginatedResult, paginate } from '@syncspace/shared';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    @InjectQueue('notifications') private readonly queue: Queue,
  ) {}

  async notify(
    userId: string,
    data: {
      workspaceId?: string;
      type: NotificationType;
      title: string;
      body: string;
      data?: Record<string, unknown>;
    },
  ) {
    await this.queue.add(
      'deliver',
      { userId, ...data },
      { removeOnComplete: 100, removeOnFail: 50, attempts: 3 },
    );
  }

  async notifyMany(
    userIds: string[],
    data: {
      workspaceId?: string;
      type: NotificationType;
      title: string;
      body: string;
      data?: Record<string, unknown>;
    },
  ) {
    await Promise.all(userIds.map((id) => this.notify(id, data)));
  }

  async deliver(job: {
    userId: string;
    workspaceId?: string;
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: job.userId,
        workspaceId: job.workspaceId,
        type: job.type,
        title: job.title,
        body: job.body,
        data: (job.data ?? {}) as object,
      },
    });
    this.realtime.emitToUser(job.userId, 'notification:new', { notification });
    return notification;
  }

  async list(userId: string, page = 1, pageSize = 20) {
    const { skip, take } = paginate(page, pageSize);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }

  async unreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { message: 'ok' };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { message: 'ok' };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  async updatePreferences(
    userId: string,
    data: Partial<{
      inAppEnabled: boolean;
      emailEnabled: boolean;
      taskAssigned: boolean;
      mentions: boolean;
      messages: boolean;
      documentCollab: boolean;
      workspaceInvites: boolean;
    }>,
  ) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }
}
