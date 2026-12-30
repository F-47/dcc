import {
  alertHooksInstallSchema,
  aiToolIdSchema,
  terminalStartSchema,
  type TAlertHooksInstall,
  type TAiToolId,
  type TTerminalStart,
} from '@deveye/shared';
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator.js';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { AgentTerminalsService } from './agent-terminals.service.js';
import {
  installAlertHooks,
  readAlertHooks,
  removeAlertHooks,
} from './alerts/alert-tools.js';
import { hookEventSchema, type THookEvent } from './alerts/hook-events.js';
import { AlertHookConfigError } from './alerts/hook-files.js';
import { TerminalAlertsService } from './alerts/terminal-alerts.service.js';
import { findShells } from './shells.js';

@Controller()
export class AgentTerminalsController {
  constructor(
    private readonly terminalsService: AgentTerminalsService,
    private readonly alertsService: TerminalAlertsService,
  ) {}

  @Get('ai/terminals')
  findAll() {
    return this.terminalsService.findAll();
  }

  @Get('ai/terminals/shells')
  findShells() {
    return findShells();
  }

  @Get('ai/terminals/alerts')
  findAlerts() {
    return this.alertsService.findAll();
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

  // AI tool hooks can't log in: a per-terminal token authenticates them.
  @Public()
  @Post('ai/terminals/alerts')
  @HttpCode(204)
  alert(
    @Headers('x-deveye-terminal') sessionId: string | undefined,
    @Headers('x-deveye-terminal-token') token: string | undefined,
    @ZodBody(hookEventSchema) hook: THookEvent,
  ) {
    this.alertsService.receive({ sessionId, token }, hook);
  }

  @Post('projects/:projectId/ai/terminals')
  start(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(terminalStartSchema) data: TTerminalStart,
  ) {
    return this.terminalsService.start(projectId, data);
  }

  @Delete('ai/terminals/:sessionId/alert')
  @HttpCode(204)
  clearAlert(@Param('sessionId', ParseUUIDPipe) sessionId: string) {
    this.alertsService.clear(sessionId);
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
