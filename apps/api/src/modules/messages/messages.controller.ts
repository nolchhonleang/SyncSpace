import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsArray, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { MessagesService } from './messages.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('messages')
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get('channels')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('channels:view')
  channels(@CurrentUser() user: AuthUser, @Query('workspaceId') workspaceId: string) {
    return this.messages.listChannels(workspaceId, user.id);
  }

  @Post('channels')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('channels:manage')
  createChannel(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      workspaceId: string;
      name: string;
      type?: 'WORKSPACE' | 'PROJECT' | 'GROUP';
      projectId?: string;
      memberIds?: string[];
    },
  ) {
    const { workspaceId, ...rest } = body;
    return this.messages.createChannel(workspaceId, user.id, rest);
  }

  @Post('dm')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('channels:participate')
  dm(
    @CurrentUser() user: AuthUser,
    @Body() body: { workspaceId: string; participantIds: string[] },
  ) {
    return this.messages.createDirect(body.workspaceId, user.id, body.participantIds);
  }

  @Get('channels/:channelId')
  list(
    @CurrentUser() user: AuthUser,
    @Param('channelId') channelId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.messages.listMessages(channelId, user.id, Number(page ?? 1), Number(pageSize ?? 50));
  }

  @Post('channels/:channelId')
  send(
    @CurrentUser() user: AuthUser,
    @Param('channelId') channelId: string,
    @Body() body: { content: string; parentId?: string },
  ) {
    return this.messages.send(channelId, user.id, body.content, body.parentId);
  }

  @Patch(':id')
  edit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { content: string },
  ) {
    return this.messages.edit(id, user.id, body.content);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.messages.remove(id, user.id);
  }

  @Post(':id/reactions')
  react(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { emoji: string },
  ) {
    return this.messages.react(id, user.id, body.emoji);
  }

  @Post('channels/:channelId/read')
  read(@CurrentUser() user: AuthUser, @Param('channelId') channelId: string) {
    return this.messages.markRead(channelId, user.id);
  }
}
