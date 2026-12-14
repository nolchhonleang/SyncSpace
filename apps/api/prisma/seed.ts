import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 12);

  const alice = await prisma.user.upsert({
    where: { email: 'alice@syncspace.dev' },
    update: {},
    create: {
      email: 'alice@syncspace.dev',
      passwordHash,
      displayName: 'Alice Chen',
      emailVerified: true,
      emailVerifiedAt: new Date(),
      notificationPrefs: { create: {} },
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: 'bob@syncspace.dev' },
    update: {},
    create: {
      email: 'bob@syncspace.dev',
      passwordHash,
      displayName: 'Bob Rivera',
      emailVerified: true,
      emailVerifiedAt: new Date(),
      notificationPrefs: { create: {} },
    },
  });

  const org = await prisma.organization.upsert({
    where: { slug: 'acme-labs' },
    update: {},
    create: {
      name: 'Acme Labs',
      slug: 'acme-labs',
      ownerId: alice.id,
      description: 'Demo organization for SyncSpace',
    },
  });

  let workspace = await prisma.workspace.findUnique({
    where: { organizationId_slug: { organizationId: org.id, slug: 'product' } },
  });

  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: {
        organizationId: org.id,
        name: 'Product',
        slug: 'product',
        description: 'Product collaboration workspace',
        members: {
          create: [
            { userId: alice.id, role: 'OWNER' },
            { userId: bob.id, role: 'MEMBER' },
          ],
        },
        channels: {
          create: {
            name: 'general',
            type: 'WORKSPACE',
            members: {
              create: [{ userId: alice.id }, { userId: bob.id }],
            },
          },
        },
        labels: {
          create: [
            { name: 'Bug', color: '#DC2626' },
            { name: 'Feature', color: '#2563EB' },
            { name: 'Research', color: '#7C3AED' },
          ],
        },
      },
    });
  }

  const project =
    (await prisma.project.findFirst({
      where: { workspaceId: workspace.id, name: 'SyncSpace Launch' },
    })) ??
    (await prisma.project.create({
      data: {
        workspaceId: workspace.id,
        name: 'SyncSpace Launch',
        description: 'Ship the collaborative workspace MVP',
        color: '#0F766E',
        ownerId: alice.id,
        members: {
          create: [{ userId: alice.id }, { userId: bob.id }],
        },
      },
    }));

  const taskCount = await prisma.task.count({ where: { projectId: project.id } });
  if (taskCount === 0) {
    await prisma.task.createMany({
      data: [
        {
          projectId: project.id,
          creatorId: alice.id,
          title: 'Design workspace switcher',
          status: 'DONE',
          priority: 'HIGH',
          position: 1,
          completedAt: new Date(),
        },
        {
          projectId: project.id,
          creatorId: alice.id,
          title: 'Implement realtime presence',
          status: 'IN_PROGRESS',
          priority: 'URGENT',
          position: 1,
        },
        {
          projectId: project.id,
          creatorId: bob.id,
          title: 'Build Kanban board',
          status: 'TODO',
          priority: 'HIGH',
          position: 1,
        },
        {
          projectId: project.id,
          creatorId: alice.id,
          title: 'Document sync architecture',
          status: 'IN_REVIEW',
          priority: 'MEDIUM',
          position: 1,
        },
        {
          projectId: project.id,
          creatorId: bob.id,
          title: 'Offline queue queue',
          status: 'BACKLOG',
          priority: 'MEDIUM',
          position: 1,
        },
      ],
    });

    const presenceTask = await prisma.task.findFirst({
      where: { projectId: project.id, title: 'Implement realtime presence' },
    });
    if (presenceTask) {
      await prisma.taskAssignee.createMany({
        data: [
          { taskId: presenceTask.id, userId: alice.id },
          { taskId: presenceTask.id, userId: bob.id },
        ],
        skipDuplicates: true,
      });
    }

    const parentTasks = await prisma.task.findMany({
      where: { projectId: project.id, deletedAt: null, parentId: null },
      select: { status: true },
    });
    const doneCount = parentTasks.filter((t) => t.status === 'DONE').length;
    const progress = parentTasks.length
      ? Math.round((doneCount / parentTasks.length) * 100)
      : 0;
    await prisma.project.update({ where: { id: project.id }, data: { progress } });
  }

  const docCount = await prisma.document.count({ where: { workspaceId: workspace.id } });
  if (docCount === 0) {
    await prisma.document.create({
      data: {
        workspaceId: workspace.id,
        projectId: project.id,
        creatorId: alice.id,
        title: 'Team Handbook',
        plainText: 'Welcome to SyncSpace. Collaborate in real time.',
      },
    });
  }

  const channel = await prisma.channel.findFirst({
    where: { workspaceId: workspace.id, name: 'general' },
  });
  if (channel) {
    const msgCount = await prisma.message.count({ where: { channelId: channel.id } });
    if (msgCount === 0) {
      await prisma.message.createMany({
        data: [
          {
            channelId: channel.id,
            authorId: alice.id,
            content: 'Welcome to the Product workspace!',
          },
          {
            channelId: channel.id,
            authorId: bob.id,
            content: 'Ready to ship collaborative editing today.',
          },
        ],
      });
    }
  }

  await prisma.workflowDefinition.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      workspaceId: workspace.id,
      creatorId: alice.id,
      name: 'Urgent task alert',
      description: 'Notify managers when an urgent task is created',
      enabled: true,
      triggerType: 'TASK_CREATED',
      conditions: { priority: 'URGENT' },
      actions: [
        {
          type: 'NOTIFY_ROLE',
          config: {
            role: 'OWNER',
            title: 'Urgent task created',
            body: 'An urgent task needs attention',
          },
        },
      ],
    },
  });

  console.log('Seed complete');
  console.log('Users: alice@syncspace.dev / bob@syncspace.dev');
  console.log('Password: Password123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
