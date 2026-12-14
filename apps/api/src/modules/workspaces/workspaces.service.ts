import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { canAssignRole, slugify } from '@syncspace/shared';
import type { WorkspaceRole } from '@syncspace/types';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async assertMembership(workspaceId: string, userId: string) {
    const membership = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      include: { workspace: true },
    });
    if (!membership || membership.workspace.deletedAt) {
      throw new NotFoundException('Workspace not found');
    }
    return membership;
  }

  async create(
    userId: string,
    organizationId: string,
    data: { name: string; slug?: string; description?: string; visibility?: 'PRIVATE' | 'INTERNAL' },
  ) {
    const org = await this.prisma.organization.findFirst({
      where: {
        id: organizationId,
        deletedAt: null,
        OR: [
          { ownerId: userId },
          {
            workspaces: {
              some: { members: { some: { userId, role: { in: ['OWNER', 'ADMIN'] } } } },
            },
          },
        ],
      },
    });
    if (!org) throw new ForbiddenException('Cannot create workspace in this organization');

    const slug = data.slug ?? slugify(data.name);
    const existing = await this.prisma.workspace.findUnique({
      where: { organizationId_slug: { organizationId, slug } },
    });
    if (existing) throw new ConflictException('Workspace slug already exists');

    return this.prisma.workspace.create({
      data: {
        organizationId,
        name: data.name,
        slug,
        description: data.description,
        visibility: data.visibility ?? 'PRIVATE',
        members: { create: { userId, role: 'OWNER' } },
        channels: {
          create: {
            name: 'general',
            type: 'WORKSPACE',
            members: { create: { userId } },
          },
        },
      },
      include: { members: true },
    });
  }

  async listForUser(userId: string) {
    return this.prisma.workspaceMember.findMany({
      where: { userId, workspace: { deletedAt: null } },
      include: {
        workspace: {
          include: {
            organization: { select: { id: true, name: true, slug: true } },
            _count: { select: { members: true, projects: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async get(workspaceId: string, userId: string) {
    await this.assertMembership(workspaceId, userId);
    return this.prisma.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        _count: { select: { members: true, projects: true, documents: true } },
      },
    });
  }

  async update(
    workspaceId: string,
    userId: string,
    data: { name?: string; description?: string; visibility?: 'PRIVATE' | 'INTERNAL'; settings?: object },
  ) {
    const membership = await this.assertMembership(workspaceId, userId);
    if (!['OWNER', 'ADMIN'].includes(membership.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return this.prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        name: data.name,
        description: data.description,
        visibility: data.visibility,
        settings: data.settings as never,
      },
    });
  }

  async listMembers(workspaceId: string, userId: string) {
    await this.assertMembership(workspaceId, userId);
    return this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            avatarUrl: true,
            lastActiveAt: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async invite(
    workspaceId: string,
    inviterId: string,
    data: { email: string; role?: WorkspaceRole; message?: string },
  ) {
    const membership = await this.assertMembership(workspaceId, inviterId);
    if (!['OWNER', 'ADMIN', 'MANAGER'].includes(membership.role)) {
      throw new ForbiddenException('Cannot invite members');
    }
    const role = (data.role ?? 'MEMBER') as WorkspaceRole;
    if (role === 'OWNER' || !canAssignRole(membership.role as WorkspaceRole, role)) {
      throw new ForbiddenException('Cannot assign this role');
    }

    const email = data.email.toLowerCase().trim();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const already = await this.prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: existingUser.id } },
      });
      if (already) throw new ConflictException('User is already a member');
    }

    const rawToken = randomBytes(32).toString('hex');
    const invitation = await this.prisma.workspaceInvitation.create({
      data: {
        workspaceId,
        email,
        role,
        message: data.message,
        invitedById: inviterId,
        tokenHash: createHash('sha256').update(rawToken).digest('hex'),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
      },
    });

    if (existingUser) {
      await this.prisma.notification.create({
        data: {
          userId: existingUser.id,
          workspaceId,
          type: 'WORKSPACE_INVITE',
          title: 'Workspace invitation',
          body: `You were invited to join a workspace as ${role}`,
          data: { invitationId: invitation.id },
        },
      });
    }

    return {
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expiresAt,
      },
      inviteToken: rawToken,
    };
  }

  async respondToInvite(userId: string, token: string, accept: boolean) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const invite = await this.prisma.workspaceInvitation.findFirst({
      where: {
        tokenHash,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
    });
    if (!invite) throw new BadRequestException('Invalid or expired invitation');

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
      throw new ForbiddenException('Invitation email does not match your account');
    }

    if (!accept) {
      await this.prisma.workspaceInvitation.update({
        where: { id: invite.id },
        data: { status: 'REJECTED', respondedAt: new Date() },
      });
      return { message: 'Invitation rejected' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.workspaceInvitation.update({
        where: { id: invite.id },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      });
      await tx.workspaceMember.create({
        data: {
          workspaceId: invite.workspaceId,
          userId,
          role: invite.role,
        },
      });
      const general = await tx.channel.findFirst({
        where: { workspaceId: invite.workspaceId, name: 'general', type: 'WORKSPACE' },
      });
      if (general) {
        await tx.channelMember.upsert({
          where: { channelId_userId: { channelId: general.id, userId } },
          create: { channelId: general.id, userId },
          update: {},
        });
      }
      await tx.activity.create({
        data: {
          workspaceId: invite.workspaceId,
          actorId: userId,
          action: 'MEMBER_JOINED',
          resourceType: 'workspace_member',
          summary: `${user.displayName} joined the workspace`,
        },
      });
    });

    return { message: 'Invitation accepted', workspaceId: invite.workspaceId };
  }

  async updateMemberRole(
    workspaceId: string,
    actorId: string,
    memberUserId: string,
    role: WorkspaceRole,
  ) {
    const actor = await this.assertMembership(workspaceId, actorId);
    const target = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: memberUserId } },
    });
    if (!target) throw new NotFoundException('Member not found');
    if (target.role === 'OWNER') throw new ForbiddenException('Cannot change owner role');
    if (role === 'OWNER') throw new BadRequestException('Use ownership transfer instead');
    if (!canAssignRole(actor.role as WorkspaceRole, role)) {
      throw new ForbiddenException('Cannot assign this role');
    }
    if (!canAssignRole(actor.role as WorkspaceRole, target.role as WorkspaceRole)) {
      throw new ForbiddenException('Cannot modify this member');
    }

    const updated = await this.prisma.workspaceMember.update({
      where: { id: target.id },
      data: { role },
    });
    await this.prisma.auditEvent.create({
      data: {
        workspaceId,
        actorId,
        action: 'ROLE_CHANGED',
        resourceType: 'workspace_member',
        resourceId: target.id,
        metadata: { userId: memberUserId, role },
      },
    });
    return updated;
  }

  async removeMember(workspaceId: string, actorId: string, memberUserId: string) {
    const actor = await this.assertMembership(workspaceId, actorId);
    const target = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: memberUserId } },
    });
    if (!target) throw new NotFoundException('Member not found');
    if (target.role === 'OWNER') throw new ForbiddenException('Cannot remove the owner');
    if (actorId !== memberUserId && !['OWNER', 'ADMIN'].includes(actor.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    await this.prisma.workspaceMember.delete({ where: { id: target.id } });
    return { message: 'Member removed' };
  }
}
