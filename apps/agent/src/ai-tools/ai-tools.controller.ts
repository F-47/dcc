import {
  aiToolIdSchema,
  aiUsageQuerySchema,
  type TAiToolId,
  type TAiUsageQuery,
} from '@deveye/shared';
import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ZodQuery } from '../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { AiToolsService } from './ai-tools.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { listAiModels } from './installed/ai-models.js';

@Controller()
export class AiToolsController {
  constructor(
    private readonly aiToolsService: AiToolsService,
    private readonly aiUsageService: AiUsageService,
  ) {}

  @Get('ai/tools')
  findAll() {
    return this.aiToolsService.findAll();
  }

  @Get('ai/tools/:id/models')
  models(@Param('id', new ZodValidationPipe(aiToolIdSchema)) id: TAiToolId) {
    return listAiModels(id);
  }

  @Get('ai/tools/usage')
  usage(@ZodQuery(aiUsageQuerySchema) query: TAiUsageQuery) {
    return this.aiUsageService.report(query.days, query.fresh);
  }

  @Get('projects/:projectId/ai/tools/usage')
  projectUsage(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(aiUsageQuerySchema) query: TAiUsageQuery,
  ) {
    return this.aiUsageService.projectReport(
      projectId,
      query.days,
      query.fresh,
    );
  }

  @Post('ai/tools/:id/install')
  install(@Param('id', new ZodValidationPipe(aiToolIdSchema)) id: TAiToolId) {
    return this.aiToolsService.install(id);
  }

  @Post('ai/tools/:id/uninstall')
  uninstall(@Param('id', new ZodValidationPipe(aiToolIdSchema)) id: TAiToolId) {
    return this.aiToolsService.uninstall(id);
  }
}
