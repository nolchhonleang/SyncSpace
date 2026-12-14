import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasPermission } from '@syncspace/shared';
import type { Permission, WorkspaceRole } from '@syncspace/types';
import { PERMISSIONS_KEY } from '../../../common/decorators/permissions.decorator';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class WorkspacePermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<{
      user: { id: string };
      params: Record<string, string>;
      query: Record<string, string>;
      body: Record<string, string>;
      workspaceMembership?: { role: WorkspaceRole; workspaceId: string };
    }>();

    const workspaceId =
      request.params.workspaceId ||
      request.query.workspaceId ||
      request.body.workspaceId;

    if (!workspaceId) {
      throw new ForbiddenException('Workspace context required');
    }

    const membership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: request.user.id,
        },
      },
      include: {
        workspace: { select: { deletedAt: true } },
      },
    });

    if (!membership || membership.workspace.deletedAt) {
      throw new NotFoundException('Workspace not found');
    }

    const role = membership.role as WorkspaceRole;
    const allowed = required.every((p) => hasPermission(role, p));
    if (!allowed) {
      throw new ForbiddenException('Insufficient permissions');
    }

    request.workspaceMembership = {
      role,
      workspaceId,
    };
    return true;
  }
}
