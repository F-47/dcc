import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { ProjectSummaryController } from './project-summary.controller.js';
import { ProjectSummaryService } from './project-summary.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [ProjectSummaryController],
  providers: [ProjectSummaryService],
})
export class ProjectSummaryModule {}
