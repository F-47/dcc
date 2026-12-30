import { writeSummarySchema, type TWriteSummary } from '@deveye/shared';
import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { ProjectSummaryService } from './project-summary.service.js';

@Controller()
export class ProjectSummaryController {
  constructor(private readonly summaryService: ProjectSummaryService) {}

  @Get('summaries/in-progress')
  findInProgress() {
    return this.summaryService.findInProgress();
  }

  @Get('projects/:projectId/summary')
  find(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.summaryService.find(projectId);
  }

  @Post('projects/:projectId/summary')
  generate(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(writeSummarySchema) request: TWriteSummary,
  ) {
    return this.summaryService.generate(projectId, request);
  }
}
