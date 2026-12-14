import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { WorkflowTriggerType } from '@prisma/client';
import { WorkflowsService } from './workflows.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('workflows')
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Post()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('workflows:manage')
  create(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      workspaceId: string;
      name: string;
      description?: string;
      enabled?: boolean;
      triggerType: WorkflowTriggerType;
      conditions?: Record<string, unknown>;
      actions: Array<{ type: string; config: Record<string, unknown> }>;
    },
  ) {
    const { workspaceId, ...rest } = body;
    return this.workflows.create(workspaceId, user.id, rest);
  }

  @Get()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('workflows:manage')
  list(@CurrentUser() user: AuthUser, @Query('workspaceId') workspaceId: string) {
    return this.workflows.list(workspaceId, user.id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workflows.update(id, user.id, body as never);
  }

  @Get(':id/executions')
  executions(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.workflows.executions(id, user.id);
  }
}
