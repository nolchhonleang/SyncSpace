import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { hasPermission } from '@syncspace/shared';
import type { WorkspaceRole } from '@syncspace/types';
import { FilesService } from './files.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { WorkspacesService } from '../workspaces/workspaces.service';

@Controller('files')
export class FilesController {
  constructor(
    private readonly files: FilesService,
    private readonly workspaces: WorkspacesService,
  ) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } }))
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { workspaceId: string; projectId?: string; taskId?: string },
    @Query('workspaceId') workspaceIdQuery?: string,
  ) {
    // Multipart fields are unavailable to guards (guards run before interceptors),
    // so authorize inside the handler after multer parses the form body.
    const workspaceId = body.workspaceId || workspaceIdQuery;
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }
    if (!file) {
      throw new BadRequestException('file is required');
    }
    const membership = await this.workspaces.assertMembership(workspaceId, user.id);
    if (!hasPermission(membership.role as WorkspaceRole, 'files:upload')) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return this.files.upload(workspaceId, user.id, file, body);
  }

  @Get()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('files:view')
  list(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.files.list(workspaceId, user.id, Number(page ?? 1), Number(pageSize ?? 20));
  }

  @Get(':id/download')
  download(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.files.getDownloadUrl(id, user.id);
  }

  @Get(':id/content')
  async content(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { stream, file } = await this.files.getLocalContent(id, user.id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    stream.pipe(res);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { fileName: string },
  ) {
    return this.files.rename(id, user.id, body.fileName);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.files.remove(id, user.id);
  }
}
