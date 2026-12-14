import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NotificationType } from '@prisma/client';
import { NotificationsService } from './notifications.service';

@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  constructor(private readonly notifications: NotificationsService) {
    super();
  }

  async process(
    job: Job<{
      userId: string;
      workspaceId?: string;
      type: NotificationType;
      title: string;
      body: string;
      data?: Record<string, unknown>;
    }>,
  ) {
    if (job.name === 'deliver') {
      return this.notifications.deliver(job.data);
    }
  }
}
