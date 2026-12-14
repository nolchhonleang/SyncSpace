import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ActivityService } from './activity.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('projects:view')
  list(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.activity.list(workspaceId, user.id, Number(page ?? 1), Number(pageSize ?? 30));
  }

  @Get('audit')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('audit:view')
  audit(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.activity.listAudit(workspaceId, user.id, Number(page ?? 1), Number(pageSize ?? 30));
  }
}
