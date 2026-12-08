import { aiToolIdSchema, type TAiToolId } from '@dcc/shared';
import { Controller, Get, Param, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { AiToolsService } from './ai-tools.service.js';

@Controller('ai/tools')
export class AiToolsController {
  constructor(private readonly aiToolsService: AiToolsService) {}

  @Get()
  findAll() {
    return this.aiToolsService.findAll();
  }

  @Post(':id/install')
  install(@Param('id', new ZodValidationPipe(aiToolIdSchema)) id: TAiToolId) {
    return this.aiToolsService.install(id);
  }
}
