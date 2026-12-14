import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('documents:edit')
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: { workspaceId: string; title: string; projectId?: string },
  ) {
    return this.documents.create(body.workspaceId, user.id, body);
  }

  @Get()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('documents:view')
  list(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.documents.list(workspaceId, user.id, Number(page ?? 1), Number(pageSize ?? 20));
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.documents.get(id, user.id);
  }

  @Post(':id/state')
  saveState(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { yjsStateBase64: string; plainText?: string; createVersion?: boolean },
  ) {
    return this.documents.saveState(id, user.id, body);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { title: string },
  ) {
    return this.documents.rename(id, user.id, body.title);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.documents.remove(id, user.id);
  }
}
