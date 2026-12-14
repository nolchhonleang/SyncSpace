import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { buildPaginatedResult, paginate } from '@syncspace/shared';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async create(
    workspaceId: string,
    userId: string,
    data: { title: string; projectId?: string | null },
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const doc = await this.prisma.document.create({
      data: {
        workspaceId,
        creatorId: userId,
        title: data.title,
        projectId: data.projectId ?? null,
      },
    });
    await this.prisma.activity.create({
      data: {
        workspaceId,
        actorId: userId,
        action: 'DOCUMENT_CREATED',
        resourceType: 'document',
        resourceId: doc.id,
        summary: `Created document ${doc.title}`,
      },
    });
    return doc;
  }

  async list(workspaceId: string, userId: string, page = 1, pageSize = 20) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const { skip, take } = paginate(page, pageSize);
    const where = { workspaceId, deletedAt: null };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          title: true,
          projectId: true,
          creatorId: true,
          createdAt: true,
          updatedAt: true,
          creator: { select: { id: true, displayName: true, avatarUrl: true } },
        },
      }),
      this.prisma.document.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }

  async get(documentId: string, userId: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, deletedAt: null },
      include: {
        creator: { select: { id: true, displayName: true, avatarUrl: true } },
        versions: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!doc) throw new NotFoundException('Document not found');
    await this.workspaces.assertMembership(doc.workspaceId, userId);
    return {
      ...doc,
      yjsState: doc.yjsState ? Buffer.from(doc.yjsState).toString('base64') : null,
      versions: doc.versions.map((v) => ({
        id: v.id,
        createdAt: v.createdAt,
        createdBy: v.createdBy,
        plainText: v.plainText,
      })),
    };
  }

  async saveState(
    documentId: string,
    userId: string,
    data: { yjsStateBase64: string; plainText?: string; createVersion?: boolean },
  ) {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, deletedAt: null },
    });
    if (!doc) throw new NotFoundException('Document not found');
    await this.workspaces.assertMembership(doc.workspaceId, userId);

    const yjsState = Buffer.from(data.yjsStateBase64, 'base64');
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.document.update({
        where: { id: documentId },
        data: {
          yjsState,
          plainText: data.plainText,
        },
      });
      if (data.createVersion) {
        await tx.documentVersion.create({
          data: {
            documentId,
            yjsState,
            plainText: data.plainText,
            createdBy: userId,
          },
        });
      }
      return result;
    });

    this.realtime.emitToWorkspace(doc.workspaceId, 'document:updated', {
      documentId,
      updatedAt: updated.updatedAt,
      actorId: userId,
    });

    return { id: updated.id, updatedAt: updated.updatedAt, status: 'SAVED' };
  }

  async rename(documentId: string, userId: string, title: string) {
    const doc = await this.get(documentId, userId);
    return this.prisma.document.update({
      where: { id: doc.id },
      data: { title },
      select: { id: true, title: true, updatedAt: true },
    });
  }

  async remove(documentId: string, userId: string) {
    const doc = await this.get(documentId, userId);
    await this.prisma.document.update({
      where: { id: doc.id },
      data: { deletedAt: new Date() },
    });
    return { message: 'deleted' };
  }
}
