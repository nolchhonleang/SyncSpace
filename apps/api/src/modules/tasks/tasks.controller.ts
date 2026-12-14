import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TaskPriority, TaskStatus } from '@prisma/client';
import { TasksService } from './tasks.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

class CreateTaskDto {
  @IsUUID()
  projectId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  assigneeIds?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  labelIds?: string[];

  @IsOptional()
  @IsString()
  startDate?: string | null;

  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @IsOptional()
  @IsUUID()
  parentId?: string | null;
}

class ReorderItemDto {
  @IsUUID()
  id!: string;

  @IsEnum(TaskStatus)
  status!: TaskStatus;

  @IsInt()
  @Min(0)
  position!: number;
}

class ReorderDto {
  @IsUUID()
  projectId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReorderItemDto)
  updates!: ReorderItemDto[];
}

class CommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto) {
    const { projectId, ...rest } = dto;
    return this.tasks.create(projectId, user.id, rest);
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('status') status?: TaskStatus,
    @Query('assigneeId') assigneeId?: string,
    @Query('search') search?: string,
  ) {
    return this.tasks.list(projectId, user.id, {
      page: Number(page ?? 1),
      pageSize: Number(pageSize ?? 50),
      status,
      assigneeId,
      search,
    });
  }

  @Get('mine')
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('tasks:view')
  mine(@CurrentUser() user: AuthUser, @Query('workspaceId') workspaceId: string) {
    return this.tasks.myTasks(workspaceId, user.id);
  }

  @Get('board/:projectId')
  board(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.tasks.board(projectId, user.id);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tasks.get(id, user.id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Partial<CreateTaskDto>,
  ) {
    return this.tasks.update(id, user.id, body);
  }

  @Post('reorder')
  reorder(@CurrentUser() user: AuthUser, @Body() dto: ReorderDto) {
    return this.tasks.reorder(dto.projectId, user.id, dto.updates);
  }

  @Post(':id/comments')
  comment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CommentDto,
  ) {
    return this.tasks.addComment(id, user.id, dto.body, dto.parentId);
  }
}
