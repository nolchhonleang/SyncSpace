import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { buildPaginatedResult, paginate } from '@syncspace/shared';

@Injectable()
export class ActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
  ) {}

  async list(workspaceId: string, userId: string, page = 1, pageSize = 30) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const { skip, take } = paginate(page, pageSize);
    const where = { workspaceId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.activity.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, displayName: true, avatarUrl: true } },
        },
      }),
      this.prisma.activity.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }

  async listAudit(workspaceId: string, userId: string, page = 1, pageSize = 30) {
    const membership = await this.workspaces.assertMembership(workspaceId, userId);
    if (!['OWNER', 'ADMIN'].includes(membership.role)) {
      throw new ForbiddenException('Audit logs require admin access');
    }
    const { skip, take } = paginate(page, pageSize);
    const where = { workspaceId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditEvent.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, displayName: true, email: true } },
        },
      }),
      this.prisma.auditEvent.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }
}
