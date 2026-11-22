import {
  type TStartDevServerPayload,
  startDevServerPayloadSchema,
} from '@dcc/shared';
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

@Controller()
export class DevServersController {
  constructor(private readonly devServersService: DevServersService) {}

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
    @ZodBody(startDevServerPayloadSchema)
    data: TStartDevServerPayload,
  ) {
    return this.devServersService.start(projectId, data);
  }

  @Post('projects/:projectId/dev-servers/:serverId/stop')
  stop(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('serverId') serverId: string,
  ) {
    return this.devServersService.stop(projectId, serverId);
  }

  @Post('projects/:projectId/dev-servers/:serverId/restart')
  restart(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('serverId') serverId: string,
  ) {
    return this.devServersService.restart(projectId, serverId);
  }

  @Delete('projects/:projectId/dev-servers/:serverId')
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('serverId') serverId: string,
  ) {
    return this.devServersService.remove(projectId, serverId);
  }
}
