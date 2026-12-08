import { Module } from '@nestjs/common';
import { DevServersModule } from '../dev-servers/dev-servers.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { WorkflowRunner } from './workflow.runner.js';
import { WorkflowsController } from './workflows.controller.js';
import { WorkflowsService } from './workflows.service.js';

@Module({
  imports: [DevServersModule, ProjectsModule],
  controllers: [WorkflowsController],
  providers: [WorkflowsService, WorkflowRunner],
})
export class WorkflowsModule {}
