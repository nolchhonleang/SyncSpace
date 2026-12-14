import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { SyncService } from './sync.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Post('push')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('tasks:manage')
  push(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      workspaceId: string;
      operations: Array<{
        clientId: string;
        entityType: string;
        entityId: string;
        operation: string;
        payload: Record<string, unknown>;
        clientUpdatedAt?: string;
      }>;
    },
  ) {
    return this.sync.push(body.workspaceId, user.id, body.operations);
  }

  @Get('pending')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('tasks:view')
  pending(@CurrentUser() user: AuthUser, @Query('workspaceId') workspaceId: string) {
    return this.sync.pending(workspaceId, user.id);
  }
}
