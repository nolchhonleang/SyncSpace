import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('dashboard')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('projects:view')
  dashboard(@CurrentUser() user: AuthUser, @Query('workspaceId') workspaceId: string) {
    return this.analytics.dashboard(workspaceId, user.id);
  }
}
