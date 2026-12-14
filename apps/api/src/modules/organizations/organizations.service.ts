import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { slugify } from '@syncspace/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, data: { name: string; slug?: string; description?: string }) {
    const slug = data.slug ?? slugify(data.name);
    const exists = await this.prisma.organization.findUnique({ where: { slug } });
    if (exists) throw new ConflictException('Organization slug already taken');

    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: data.name,
          slug,
          description: data.description,
          ownerId: userId,
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          organizationId: org.id,
          name: 'General',
          slug: 'general',
          description: 'Default workspace',
          members: {
            create: { userId, role: 'OWNER' },
          },
          channels: {
            create: {
              name: 'general',
              type: 'WORKSPACE',
              members: { create: { userId } },
            },
          },
        },
        include: { members: true, channels: true },
      });

      await tx.activity.create({
        data: {
          workspaceId: workspace.id,
          actorId: userId,
          action: 'ORGANIZATION_CREATED',
          resourceType: 'organization',
          resourceId: org.id,
          summary: `Created organization ${org.name}`,
        },
      });

      return { organization: org, defaultWorkspace: workspace };
    });
  }

  async listForUser(userId: string) {
    return this.prisma.organization.findMany({
      where: {
        deletedAt: null,
        OR: [
          { ownerId: userId },
          { workspaces: { some: { members: { some: { userId } }, deletedAt: null } } },
        ],
      },
      include: {
        workspaces: {
          where: { deletedAt: null, members: { some: { userId } } },
          include: {
            members: { where: { userId }, select: { role: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async get(orgId: string, userId: string) {
    const org = await this.prisma.organization.findFirst({
      where: {
        id: orgId,
        deletedAt: null,
        OR: [
          { ownerId: userId },
          { workspaces: { some: { members: { some: { userId } } } } },
        ],
      },
      include: {
        workspaces: {
          where: { deletedAt: null },
          include: { _count: { select: { members: true } } },
        },
      },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async update(orgId: string, userId: string, data: { name?: string; description?: string }) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org || org.deletedAt) throw new NotFoundException('Organization not found');
    if (org.ownerId !== userId) throw new ForbiddenException('Only the owner can update the organization');
    return this.prisma.organization.update({
      where: { id: orgId },
      data,
    });
  }
}
