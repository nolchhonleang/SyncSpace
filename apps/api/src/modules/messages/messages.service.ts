import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { buildPaginatedResult, paginate } from '@syncspace/shared';

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async listChannels(workspaceId: string, userId: string) {
    await this.workspaces.assertMembership(workspaceId, userId);
    return this.prisma.channel.findMany({
      where: {
        workspaceId,
        OR: [
          { type: { in: ['WORKSPACE', 'PROJECT'] }, isPrivate: false },
          { members: { some: { userId } } },
        ],
      },
      include: {
        members: {
          where: { userId },
          select: { lastReadAt: true },
        },
        _count: { select: { messages: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createChannel(
    workspaceId: string,
    userId: string,
    data: {
      name: string;
      type?: 'WORKSPACE' | 'PROJECT' | 'GROUP';
      projectId?: string;
      memberIds?: string[];
    },
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const memberIds = Array.from(new Set([userId, ...(data.memberIds ?? [])]));
    return this.prisma.channel.create({
      data: {
        workspaceId,
        name: data.name,
        type: data.type ?? 'WORKSPACE',
        projectId: data.projectId,
        members: { create: memberIds.map((id) => ({ userId: id })) },
      },
      include: { members: true },
    });
  }

  async createDirect(workspaceId: string, userId: string, participantIds: string[]) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const all = Array.from(new Set([userId, ...participantIds])).sort();
    const existing = await this.prisma.channel.findMany({
      where: { workspaceId, type: 'DIRECT' },
      include: { members: true },
    });
    const match = existing.find((ch) => {
      const ids = ch.members.map((m) => m.userId).sort();
      return ids.length === all.length && ids.every((id, i) => id === all[i]);
    });
    if (match) return match;

    return this.prisma.channel.create({
      data: {
        workspaceId,
        name: `dm-${all.join('-').slice(0, 60)}`,
        type: 'DIRECT',
        isPrivate: true,
        members: { create: all.map((id) => ({ userId: id })) },
      },
      include: { members: true },
    });
  }

  async listMessages(channelId: string, userId: string, page = 1, pageSize = 50) {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      include: { members: { where: { userId } } },
    });
    if (!channel) throw new NotFoundException('Channel not found');
    await this.workspaces.assertMembership(channel.workspaceId, userId);
    if (channel.isPrivate && !channel.members.length) {
      throw new ForbiddenException('Not a channel member');
    }

    const { skip, take } = paginate(page, pageSize);
    const where = { channelId, deletedAt: null };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          author: { select: { id: true, displayName: true, avatarUrl: true } },
          reactions: true,
        },
      }),
      this.prisma.message.count({ where }),
    ]);
    return buildPaginatedResult(items.reverse(), total, page, pageSize);
  }

  async send(channelId: string, userId: string, content: string, parentId?: string) {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      include: { members: true },
    });
    if (!channel) throw new NotFoundException('Channel not found');
    await this.workspaces.assertMembership(channel.workspaceId, userId);

    const message = await this.prisma.message.create({
      data: { channelId, authorId: userId, content, parentId },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        reactions: true,
      },
    });

    this.realtime.emitToWorkspace(channel.workspaceId, 'message:new', {
      message,
      channelId,
    });

    const others = channel.members.map((m) => m.userId).filter((id) => id !== userId);
    if (others.length) {
      await this.notifications.notifyMany(others, {
        workspaceId: channel.workspaceId,
        type: 'MESSAGE',
        title: 'New message',
        body: content.slice(0, 120),
        data: { channelId, messageId: message.id },
      });
    }

    return message;
  }

  async edit(messageId: string, userId: string, content: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true },
    });
    if (!message || message.deletedAt) throw new NotFoundException('Message not found');
    if (message.authorId !== userId) throw new ForbiddenException('Cannot edit this message');
    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: { content, editedAt: new Date() },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        reactions: true,
      },
    });
    this.realtime.emitToWorkspace(message.channel.workspaceId, 'message:edit', {
      message: updated,
    });
    return updated;
  }

  async remove(messageId: string, userId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (message.authorId !== userId) throw new ForbiddenException('Cannot delete this message');
    await this.prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), content: '' },
    });
    this.realtime.emitToWorkspace(message.channel.workspaceId, 'message:delete', {
      messageId,
      channelId: message.channelId,
    });
    return { message: 'deleted' };
  }

  async react(messageId: string, userId: string, emoji: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    const existing = await this.prisma.messageReaction.findUnique({
      where: {
        messageId_userId_emoji: { messageId, userId, emoji },
      },
    });
    if (existing) {
      await this.prisma.messageReaction.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.messageReaction.create({
        data: { messageId, userId, emoji },
      });
    }
    const reactions = await this.prisma.messageReaction.findMany({ where: { messageId } });
    this.realtime.emitToWorkspace(message.channel.workspaceId, 'message:react', {
      messageId,
      reactions,
    });
    return reactions;
  }

  async markRead(channelId: string, userId: string) {
    await this.prisma.channelMember.upsert({
      where: { channelId_userId: { channelId, userId } },
      create: { channelId, userId, lastReadAt: new Date() },
      update: { lastReadAt: new Date() },
    });
    return { message: 'ok' };
  }
}
