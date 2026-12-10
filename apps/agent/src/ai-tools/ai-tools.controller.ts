import {
  aiToolIdSchema,
  aiUsageQuerySchema,
  type TAiToolId,
  type TAiUsageQuery,
} from '@dcc/shared';
import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ZodQuery } from '../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { AiToolsService } from './ai-tools.service.js';
import { AiUsageService } from './ai-usage.service.js';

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

  @Post('ai/tools/:id/open')
  @HttpCode(204)
  open(@Param('id', new ZodValidationPipe(aiToolIdSchema)) id: TAiToolId) {
    return this.aiToolsService.open(id);
  }

  @Post('ai/tools/:id/install')
  install(@Param('id', new ZodValidationPipe(aiToolIdSchema)) id: TAiToolId) {
    return this.aiToolsService.install(id);
  }
}
