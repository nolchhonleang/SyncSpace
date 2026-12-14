import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const WorkspaceId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<{
      params: { workspaceId?: string };
      query: { workspaceId?: string };
      body: { workspaceId?: string };
    }>();
    return (
      request.params.workspaceId ||
      request.query.workspaceId ||
      request.body.workspaceId ||
      ''
    );
  },
);
