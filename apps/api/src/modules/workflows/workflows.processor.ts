import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { WorkflowsService } from './workflows.service';

@Processor('workflows')
export class WorkflowsProcessor extends WorkerHost {
  constructor(private readonly workflows: WorkflowsService) {
    super();
  }

  async process(job: Job<{ executionId: string }>) {
    if (job.name === 'execute') {
      await this.workflows.execute(job.data.executionId);
    }
  }
}
