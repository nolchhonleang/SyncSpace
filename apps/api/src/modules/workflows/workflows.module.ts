import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { WorkflowsService } from './workflows.service';
import { WorkflowsController } from './workflows.controller';
import { WorkflowsProcessor } from './workflows.processor';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    WorkspacesModule,
    forwardRef(() => NotificationsModule),
    BullModule.registerQueue({ name: 'workflows' }),
  ],
  controllers: [WorkflowsController],
  providers: [WorkflowsService, WorkflowsProcessor],
  exports: [WorkflowsService],
})
export class WorkflowsModule {}
