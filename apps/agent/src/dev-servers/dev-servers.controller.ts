import {
  type TAiChoice,
  type TStartDevServerRequest,
  type TStartTestRunPayload,
  aiChoiceSchema,
  startDevServerRequestSchema,
  startTestRunSchema,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { DevServersService } from './dev-servers.service.js';
import { TestFixService } from './test-fix.service.js';

@Controller()
export class DevServersController {
  constructor(
    private readonly devServersService: DevServersService,
    private readonly testFixService: TestFixService,
  ) {}

  @Get('dev-servers')
  findAll() {
    return this.devServersService.findAll();
  }

  @Get('projects/:projectId/dev-servers')
  findAllByProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.devServersService.findAllByProject(projectId);
  }

  @Post('projects/:projectId/dev-servers')
  start(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(startDevServerRequestSchema)
    data: TStartDevServerRequest,
  ) {
    return this.devServersService.start(projectId, data);
  }

  @Get('projects/:projectId/test-runs')
  findTestRuns(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.devServersService.findAllByProject(projectId, 'TEST');
  }

  @Post('projects/:projectId/test-runs')
  startTestRun(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(startTestRunSchema)
    data: TStartTestRunPayload,
  ) {
    return this.devServersService.startTestRun(projectId, data);
  }

  @Post('projects/:projectId/test-runs/:runId/fix-with-ai')
  fixWithAi(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('runId') runId: string,
    @ZodBody(aiChoiceSchema) data: TAiChoice,
  ) {
    return this.testFixService.fixWithAi(projectId, runId, data);
  }

  @Post('dev-servers/:serverId/stop')
  stop(@Param('serverId') serverId: string) {
    return this.devServersService.stop(serverId);
  }

  @Post('dev-servers/:serverId/restart')
  restart(@Param('serverId') serverId: string) {
    return this.devServersService.restart(serverId);
  }

  @Delete('dev-servers/:serverId')
  remove(@Param('serverId') serverId: string) {
    return this.devServersService.remove(serverId);
  }
}
