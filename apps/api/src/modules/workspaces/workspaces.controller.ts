import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { WorkspacesService } from './workspaces.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

class CreateWorkspaceDto {
  @IsString()
  organizationId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsEnum(['PRIVATE', 'INTERNAL'] as const)
  visibility?: 'PRIVATE' | 'INTERNAL';
}

class InviteDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsEnum(['ADMIN', 'MANAGER', 'MEMBER', 'GUEST'] as const)
  role?: 'ADMIN' | 'MANAGER' | 'MEMBER' | 'GUEST';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}

class RespondInviteDto {
  @IsString()
  token!: string;

  @IsBoolean()
  accept!: boolean;
}

class UpdateRoleDto {
  @IsEnum(['ADMIN', 'MANAGER', 'MEMBER', 'GUEST'] as const)
  role!: 'ADMIN' | 'MANAGER' | 'MEMBER' | 'GUEST';
}

@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateWorkspaceDto) {
    const { organizationId, ...rest } = dto;
    return this.workspaces.create(user.id, organizationId, rest);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.workspaces.listForUser(user.id);
  }

  @Post('invitations/respond')
  respond(@CurrentUser() user: AuthUser, @Body() dto: RespondInviteDto) {
    return this.workspaces.respondToInvite(user.id, dto.token, dto.accept);
  }

  @Get(':workspaceId')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('projects:view')
  get(@CurrentUser() user: AuthUser, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.get(workspaceId, user.id);
  }

  @Patch(':workspaceId')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('settings:manage')
  update(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') workspaceId: string,
    @Body() body: { name?: string; description?: string; visibility?: 'PRIVATE' | 'INTERNAL' },
  ) {
    return this.workspaces.update(workspaceId, user.id, body);
  }

  @Get(':workspaceId/members')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('projects:view')
  members(@CurrentUser() user: AuthUser, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.listMembers(workspaceId, user.id);
  }

  @Post(':workspaceId/invitations')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('members:invite')
  invite(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') workspaceId: string,
    @Body() dto: InviteDto,
  ) {
    return this.workspaces.invite(workspaceId, user.id, dto);
  }

  @Patch(':workspaceId/members/:memberUserId')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('members:manage')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') workspaceId: string,
    @Param('memberUserId') memberUserId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.workspaces.updateMemberRole(workspaceId, user.id, memberUserId, dto.role);
  }

  @Delete(':workspaceId/members/:memberUserId')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('members:manage')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') workspaceId: string,
    @Param('memberUserId') memberUserId: string,
  ) {
    return this.workspaces.removeMember(workspaceId, user.id, memberUserId);
  }
}
