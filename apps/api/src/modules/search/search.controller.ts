import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SearchService } from './search.service';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkspacePermissionGuard } from '../auth/guards/workspace-permission.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @UseGuards(WorkspacePermissionGuard)
  @RequirePermissions('projects:view')
  query(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId: string,
    @Query('q') q: string,
    @Query('types') types?: string,
  ) {
    return this.search.search(
      workspaceId,
      user.id,
      q ?? '',
      types ? types.split(',').map((t) => t.trim()) : undefined,
    );
  }
}
