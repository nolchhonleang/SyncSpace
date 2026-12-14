import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { SOCKET_EVENTS } from '@syncspace/config';

type AuthedSocket = Socket & { userId?: string; displayName?: string };

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGINS?.split(',') ?? ['http://localhost:3000'],
    credentials: true,
  },
  namespace: '/realtime',
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async handleConnection(client: AuthedSocket) {
    try {
      const token =
        (client.handshake.auth?.token as string) ||
        (client.handshake.headers.authorization?.replace('Bearer ', '') ?? '');
      if (!token) {
        client.disconnect(true);
        return;
      }
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string }>(token, {
        secret: this.config.get<string>('JWT_ACCESS_SECRET'),
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, displayName: true, deactivatedAt: true },
      });
      if (!user || user.deactivatedAt) {
        client.disconnect(true);
        return;
      }
      client.userId = user.id;
      client.displayName = user.displayName;
      client.join(`user:${user.id}`);
      this.logger.debug(`Socket connected ${user.id}`);
    } catch {
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: AuthedSocket) {
    if (!client.userId) return;
    const rooms = [...client.rooms].filter((r) => r.startsWith('workspace:'));
    for (const room of rooms) {
      const workspaceId = room.replace('workspace:', '');
      await this.redis.client.srem(`presence:${workspaceId}`, client.userId);
      this.server.to(room).emit(SOCKET_EVENTS.PRESENCE_UPDATE, {
        userId: client.userId,
        status: 'OFFLINE',
        timestamp: new Date().toISOString(),
      });
    }
  }

  @SubscribeMessage(SOCKET_EVENTS.JOIN_WORKSPACE)
  async joinWorkspace(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { workspaceId: string },
  ) {
    if (!client.userId || !body?.workspaceId) return { ok: false };
    const membership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: body.workspaceId, userId: client.userId },
      },
    });
    if (!membership) return { ok: false, error: 'Forbidden' };

    client.join(`workspace:${body.workspaceId}`);
    await this.redis.client.sadd(`presence:${body.workspaceId}`, client.userId);
    await this.redis.setJson(
      `presence:meta:${body.workspaceId}:${client.userId}`,
      {
        userId: client.userId,
        displayName: client.displayName,
        status: 'ONLINE',
        lastSeen: new Date().toISOString(),
      },
      60 * 30,
    );

    this.server.to(`workspace:${body.workspaceId}`).emit(SOCKET_EVENTS.PRESENCE_UPDATE, {
      userId: client.userId,
      displayName: client.displayName,
      status: 'ONLINE',
      timestamp: new Date().toISOString(),
    });

    const onlineIds = await this.redis.client.smembers(`presence:${body.workspaceId}`);
    return { ok: true, onlineUserIds: onlineIds };
  }

  @SubscribeMessage(SOCKET_EVENTS.LEAVE_WORKSPACE)
  async leaveWorkspace(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { workspaceId: string },
  ) {
    if (!client.userId || !body?.workspaceId) return;
    client.leave(`workspace:${body.workspaceId}`);
    await this.redis.client.srem(`presence:${body.workspaceId}`, client.userId);
    this.server.to(`workspace:${body.workspaceId}`).emit(SOCKET_EVENTS.PRESENCE_UPDATE, {
      userId: client.userId,
      status: 'OFFLINE',
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage(SOCKET_EVENTS.TYPING_START)
  typingStart(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { workspaceId: string; channelId: string },
  ) {
    if (!client.userId) return;
    client.to(`workspace:${body.workspaceId}`).emit(SOCKET_EVENTS.TYPING_START, {
      channelId: body.channelId,
      userId: client.userId,
      displayName: client.displayName,
    });
  }

  @SubscribeMessage(SOCKET_EVENTS.TYPING_STOP)
  typingStop(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { workspaceId: string; channelId: string },
  ) {
    if (!client.userId) return;
    client.to(`workspace:${body.workspaceId}`).emit(SOCKET_EVENTS.TYPING_STOP, {
      channelId: body.channelId,
      userId: client.userId,
    });
  }

  emitToWorkspace(workspaceId: string, event: string, payload: unknown) {
    this.server.to(`workspace:${workspaceId}`).emit(event, {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      payload,
    });
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server.to(`user:${userId}`).emit(event, {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      payload,
    });
  }

  async getOnlineUsers(workspaceId: string) {
    return this.redis.client.smembers(`presence:${workspaceId}`);
  }
}
