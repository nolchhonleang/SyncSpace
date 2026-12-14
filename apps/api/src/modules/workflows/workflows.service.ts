import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { WorkflowTriggerType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { NotificationsService } from '../notifications/notifications.service';
import { createHash } from 'crypto';
import { RedisService } from '../../redis/redis.service';

type WorkflowAction = { type: string; config: Record<string, unknown> };

@Injectable()
export class WorkflowsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly notifications: NotificationsService,
    private readonly redis: RedisService,
    @InjectQueue('workflows') private readonly queue: Queue,
  ) {}

  async create(
    workspaceId: string,
    userId: string,
    data: {
      name: string;
      description?: string;
      enabled?: boolean;
      triggerType: WorkflowTriggerType;
      conditions?: Record<string, unknown>;
      actions: WorkflowAction[];
    },
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    return this.prisma.workflowDefinition.create({
      data: {
        workspaceId,
        creatorId: userId,
        name: data.name,
        description: data.description,
        enabled: data.enabled ?? true,
        triggerType: data.triggerType,
        conditions: (data.conditions ?? {}) as object,
        actions: data.actions as object,
      },
    });
  }

  async list(workspaceId: string, userId: string) {
    await this.workspaces.assertMembership(workspaceId, userId);
    return this.prisma.workflowDefinition.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { executions: true } },
      },
    });
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      description: string;
      enabled: boolean;
      conditions: Record<string, unknown>;
      actions: WorkflowAction[];
    }>,
  ) {
    const wf = await this.prisma.workflowDefinition.findUnique({ where: { id } });
    if (!wf) throw new NotFoundException('Workflow not found');
    await this.workspaces.assertMembership(wf.workspaceId, userId);
    return this.prisma.workflowDefinition.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        enabled: data.enabled,
        conditions: data.conditions as never,
        actions: data.actions as never,
      },
    });
  }

  async executions(workflowId: string, userId: string) {
    const wf = await this.prisma.workflowDefinition.findUnique({ where: { id: workflowId } });
    if (!wf) throw new NotFoundException('Workflow not found');
    await this.workspaces.assertMembership(wf.workspaceId, userId);
    return this.prisma.workflowExecution.findMany({
      where: { workflowId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async handleTrigger(
    workspaceId: string,
    triggerType: WorkflowTriggerType,
    triggerData: Record<string, unknown>,
  ) {
    const workflows = await this.prisma.workflowDefinition.findMany({
      where: { workspaceId, enabled: true, triggerType },
    });

    for (const wf of workflows) {
      if (!this.matchesConditions(wf.conditions as Record<string, unknown>, triggerData)) {
        continue;
      }
      const dedupeKey = createHash('sha256')
        .update(
          `${wf.id}:${triggerType}:${JSON.stringify(triggerData.task && typeof triggerData.task === 'object' && 'id' in (triggerData.task as object) ? (triggerData.task as { id: string }).id : triggerData)}`,
        )
        .digest('hex');
      const locked = await this.redis.client.set(
        `wf:dedupe:${dedupeKey}`,
        '1',
        'EX',
        30,
        'NX',
      );
      if (!locked) continue;

      const execution = await this.prisma.workflowExecution.create({
        data: {
          workflowId: wf.id,
          status: 'PENDING',
          triggerData: triggerData as never,
        },
      });
      await this.queue.add(
        'execute',
        { executionId: execution.id, workflowId: wf.id },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 100 },
      );
    }
  }

  private matchesConditions(
    conditions: Record<string, unknown>,
    data: Record<string, unknown>,
  ): boolean {
    if (!conditions || !Object.keys(conditions).length) return true;
    const task = data.task as Record<string, unknown> | undefined;
    if (conditions.priority && task?.priority !== conditions.priority) return false;
    if (conditions.status && task?.status !== conditions.status) return false;
    if (conditions.urgent === true && data.urgent !== true && task?.priority !== 'URGENT') {
      return false;
    }
    return true;
  }

  async execute(executionId: string) {
    const execution = await this.prisma.workflowExecution.findUnique({
      where: { id: executionId },
      include: { workflow: true },
    });
    if (!execution) return;

    await this.prisma.workflowExecution.update({
      where: { id: executionId },
      data: { status: 'RUNNING', startedAt: new Date(), attempts: { increment: 1 } },
    });

    try {
      const actions = execution.workflow.actions as unknown as WorkflowAction[];
      const results: unknown[] = [];
      for (const action of actions) {
        results.push(await this.runAction(execution.workflow.workspaceId, action, execution.triggerData as Record<string, unknown>));
      }
      await this.prisma.workflowExecution.update({
        where: { id: executionId },
        data: {
          status: 'SUCCEEDED',
          result: results as never,
          finishedAt: new Date(),
        },
      });
    } catch (err) {
      await this.prisma.workflowExecution.update({
        where: { id: executionId },
        data: {
          status: 'FAILED',
          error: err instanceof Error ? err.message : 'Unknown error',
          finishedAt: new Date(),
        },
      });
      throw err;
    }
  }

  private async runAction(
    workspaceId: string,
    action: WorkflowAction,
    triggerData: Record<string, unknown>,
  ) {
    switch (action.type) {
      case 'NOTIFY_USER': {
        const userId = String(action.config.userId ?? '');
        if (!userId) return { skipped: true };
        await this.notifications.notify(userId, {
          workspaceId,
          type: 'WORKFLOW',
          title: String(action.config.title ?? 'Workflow notification'),
          body: String(action.config.body ?? 'A workflow action was triggered'),
          data: { triggerData },
        });
        return { notified: userId };
      }
      case 'NOTIFY_ROLE': {
        const role = String(action.config.role ?? 'MANAGER');
        const members = await this.prisma.workspaceMember.findMany({
          where: { workspaceId, role: role as never },
        });
        await this.notifications.notifyMany(
          members.map((m) => m.userId),
          {
            workspaceId,
            type: 'WORKFLOW',
            title: String(action.config.title ?? 'Workflow notification'),
            body: String(action.config.body ?? 'A workflow action was triggered'),
            data: { triggerData },
          },
        );
        return { notifiedRole: role, count: members.length };
      }
      case 'UPDATE_PROJECT_PROGRESS': {
        const projectId =
          (triggerData.projectId as string) ||
          ((triggerData.task as { projectId?: string } | undefined)?.projectId ?? '');
        if (!projectId) return { skipped: true };
        const tasks = await this.prisma.task.findMany({
          where: { projectId, deletedAt: null, parentId: null },
          select: { status: true },
        });
        const done = tasks.filter((t) => t.status === 'DONE').length;
        const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
        await this.prisma.project.update({ where: { id: projectId }, data: { progress } });
        return { progress };
      }
      case 'UPDATE_TASK_STATUS': {
        const taskId = (triggerData.task as { id?: string } | undefined)?.id;
        const status = String(action.config.status ?? '');
        if (!taskId || !status) return { skipped: true };
        await this.prisma.task.update({
          where: { id: taskId },
          data: { status: status as never },
        });
        return { taskId, status };
      }
      default:
        return { skipped: true, type: action.type };
    }
  }
}
