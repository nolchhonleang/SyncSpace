import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
  ) {}

  async search(
    workspaceId: string,
    userId: string,
    q: string,
    types?: string[],
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const query = q.trim();
    const want = new Set(
      types?.length
        ? types
        : ['projects', 'tasks', 'documents', 'messages', 'members', 'files'],
    );

    const [projects, tasks, documents, messages, members, files] = await Promise.all([
      want.has('projects')
        ? this.prisma.project.findMany({
            where: {
              workspaceId,
              deletedAt: null,
              name: { contains: query, mode: 'insensitive' },
            },
            take: 10,
            select: { id: true, name: true, color: true, updatedAt: true },
          })
        : Promise.resolve([]),
      want.has('tasks')
        ? this.prisma.task.findMany({
            where: {
              deletedAt: null,
              project: { workspaceId, deletedAt: null },
              title: { contains: query, mode: 'insensitive' },
            },
            take: 15,
            select: {
              id: true,
              title: true,
              status: true,
              priority: true,
              projectId: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      want.has('documents')
        ? this.prisma.document.findMany({
            where: {
              workspaceId,
              deletedAt: null,
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { plainText: { contains: query, mode: 'insensitive' } },
              ],
            },
            take: 10,
            select: { id: true, title: true, updatedAt: true },
          })
        : Promise.resolve([]),
      want.has('messages')
        ? this.prisma.message.findMany({
            where: {
              deletedAt: null,
              channel: { workspaceId },
              content: { contains: query, mode: 'insensitive' },
            },
            take: 10,
            select: {
              id: true,
              content: true,
              channelId: true,
              createdAt: true,
              author: { select: { id: true, displayName: true } },
            },
          })
        : Promise.resolve([]),
      want.has('members')
        ? this.prisma.workspaceMember.findMany({
            where: {
              workspaceId,
              user: {
                OR: [
                  { displayName: { contains: query, mode: 'insensitive' } },
                  { email: { contains: query, mode: 'insensitive' } },
                ],
              },
            },
            take: 10,
            include: {
              user: {
                select: { id: true, displayName: true, email: true, avatarUrl: true },
              },
            },
          })
        : Promise.resolve([]),
      want.has('files')
        ? this.prisma.fileObject.findMany({
            where: {
              workspaceId,
              deletedAt: null,
              fileName: { contains: query, mode: 'insensitive' },
            },
            take: 10,
            select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
          })
        : Promise.resolve([]),
    ]);

    return {
      query,
      results: {
        projects,
        tasks,
        documents,
        messages,
        members: members.map((m) => ({ ...m.user, role: m.role })),
        files,
      },
    };
  }
}
