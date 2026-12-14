import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
  ) {}

  async push(
    workspaceId: string,
    userId: string,
    operations: Array<{
      clientId: string;
      entityType: string;
      entityId: string;
      operation: string;
      payload: Record<string, unknown>;
      clientUpdatedAt?: string;
    }>,
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const results = [];

    for (const op of operations) {
      if (!op.clientId || !op.entityType || !op.entityId || !op.operation) {
        results.push({
          clientId: op.clientId,
          status: 'FAILED',
          message: 'clientId, entityType, entityId, and operation are required',
        });
        continue;
      }
      const existing = await this.prisma.syncRecord.findUnique({
        where: {
          clientId_entityType_entityId_operation: {
            clientId: op.clientId,
            entityType: op.entityType,
            entityId: op.entityId,
            operation: op.operation,
          },
        },
      });

      if (existing?.status === 'SYNCED') {
        results.push({ ...existing, deduplicated: true });
        continue;
      }

      try {
        const applied = await this.applyOperation(workspaceId, userId, op);
        const record = await this.prisma.syncRecord.upsert({
          where: {
            clientId_entityType_entityId_operation: {
              clientId: op.clientId,
              entityType: op.entityType,
              entityId: op.entityId,
              operation: op.operation,
            },
          },
          create: {
            workspaceId,
            userId,
            clientId: op.clientId,
            entityType: op.entityType,
            entityId: op.entityId,
            operation: op.operation,
            payload: op.payload as object,
            status: 'SYNCED',
            syncedAt: new Date(),
            serverVersion: applied.version,
          },
          update: {
            status: 'SYNCED',
            syncedAt: new Date(),
            payload: op.payload as object,
            serverVersion: applied.version,
          },
        });
        results.push({ ...record, serverEntity: applied.entity });
      } catch (err) {
        if (err instanceof ConflictException) {
          const record = await this.prisma.syncRecord.create({
            data: {
              workspaceId,
              userId,
              clientId: `${op.clientId}-conflict-${Date.now()}`,
              entityType: op.entityType,
              entityId: op.entityId,
              operation: op.operation,
              payload: op.payload as object,
              status: 'CONFLICT',
            },
          });
          results.push({
            ...record,
            conflict: true,
            message: err.message,
          });
        } else {
          results.push({
            clientId: op.clientId,
            status: 'FAILED',
            message: err instanceof Error ? err.message : 'sync failed',
          });
        }
      }
    }

    return { results };
  }

  private async applyOperation(
    workspaceId: string,
    userId: string,
    op: {
      entityType: string;
      entityId: string;
      operation: string;
      payload: Record<string, unknown>;
      clientUpdatedAt?: string;
    },
  ) {
    if (op.entityType === 'task' && op.operation === 'update') {
      const task = await this.prisma.task.findFirst({
        where: { id: op.entityId, project: { workspaceId } },
      });
      if (!task) throw new ConflictException('Task not found');
      if (
        op.clientUpdatedAt &&
        task.updatedAt > new Date(op.clientUpdatedAt) &&
        JSON.stringify({
          title: task.title,
          status: task.status,
          priority: task.priority,
        }) !==
          JSON.stringify({
            title: op.payload.title ?? task.title,
            status: op.payload.status ?? task.status,
            priority: op.payload.priority ?? task.priority,
          })
      ) {
        throw new ConflictException('Server version is newer; conflict requires attention');
      }
      const updated = await this.prisma.task.update({
        where: { id: op.entityId },
        data: {
          title: (op.payload.title as string) ?? undefined,
          description: (op.payload.description as string) ?? undefined,
          status: (op.payload.status as never) ?? undefined,
          priority: (op.payload.priority as never) ?? undefined,
        },
      });
      return { entity: updated, version: Math.floor(updated.updatedAt.getTime() / 1000) };
    }

    if (op.entityType === 'comment' && op.operation === 'create') {
      const created = await this.prisma.comment.create({
        data: {
          id: op.entityId,
          taskId: op.payload.taskId as string,
          authorId: userId,
          body: String(op.payload.body ?? ''),
        },
      });
      return { entity: created, version: Math.floor(created.createdAt.getTime() / 1000) };
    }

    throw new ConflictException(`Unsupported sync operation ${op.entityType}:${op.operation}`);
  }

  async pending(workspaceId: string, userId: string) {
    await this.workspaces.assertMembership(workspaceId, userId);
    return this.prisma.syncRecord.findMany({
      where: {
        workspaceId,
        userId,
        status: { in: ['PENDING', 'CONFLICT', 'FAILED'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
