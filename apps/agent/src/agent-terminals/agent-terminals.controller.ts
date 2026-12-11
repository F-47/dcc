import {
  alertHooksInstallSchema,
  aiToolIdSchema,
  terminalStartSchema,
  type TAlertHooksInstall,
  type TAiToolId,
  type TTerminalStart,
} from '@dcc/shared';
import {
  BadRequestException,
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
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { AgentTerminalsService } from './agent-terminals.service.js';
import {
  installAlertHooks,
  readAlertHooks,
  removeAlertHooks,
} from './alerts/alert-tools.js';
import { AlertHookConfigError } from './alerts/hook-files.js';

@Controller()
export class AgentTerminalsController {
  constructor(private readonly terminalsService: AgentTerminalsService) {}

  @Get('ai/terminals')
  findAll() {
    return this.terminalsService.findAll();
  }

  @Get('ai/terminals/alert-hooks')
  findAlertHooks() {
    return readAlertHooks();
  }

  @Post('ai/terminals/alert-hooks')
  installHooks(
    @ZodBody(alertHooksInstallSchema) { tools }: TAlertHooksInstall,
  ) {
    return installAlertHooks(tools).catch(asBadRequest);
  }

  @Delete('ai/terminals/alert-hooks/:tool')
  removeHooks(
    @Param('tool', new ZodValidationPipe(aiToolIdSchema))
    tool: TAiToolId,
  ) {
    return removeAlertHooks(tool).catch(asBadRequest);
  }

  @Post('ai/terminals')
  startInHome(@ZodBody(terminalStartSchema) data: TTerminalStart) {
    return this.terminalsService.startInHome(data);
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

function asBadRequest(error: unknown): never {
  if (error instanceof AlertHookConfigError) {
    throw new BadRequestException(error.message);
  }
  throw error;
}
