import { terminalStartSchema, type TTerminalStart } from '@dcc/shared';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { AgentTerminalsService } from './agent-terminals.service.js';

@Controller()
export class AgentTerminalsController {
  constructor(private readonly terminalsService: AgentTerminalsService) {}

  @Get('projects/:projectId/ai/terminals')
  findForProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.terminalsService.findForProject(projectId);
  }

  @Post('projects/:projectId/ai/terminals')
  start(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(terminalStartSchema) data: TTerminalStart,
  ) {
    return this.terminalsService.start(projectId, data);
  }

  @Delete('ai/terminals/:sessionId')
  @HttpCode(204)
  remove(@Param('sessionId', ParseUUIDPipe) sessionId: string) {
    this.terminalsService.remove(sessionId);
  }
}
