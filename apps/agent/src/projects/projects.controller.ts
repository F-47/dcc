import {
  type TCreateProjectPayload,
  type TParsedPaginationQuery,
  type TStartDevServerPayload,
  type TUpdateProjectPayload,
  createProjectPayloadSchema,
  paginationQuerySchema,
  startDevServerPayloadSchema,
  updateProjectPayloadSchema,
} from '@dcc/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { DevServersService } from './dev-servers/dev-servers.service.js';
import { ProjectsService } from './projects.service.js';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly devServersService: DevServersService,
  ) {}

  @Post('select-folder')
  selectFolder() {
    return this.projectsService.selectFolder();
  }

  @Post()
  create(
    @ZodBody(createProjectPayloadSchema)
    data: TCreateProjectPayload,
  ) {
    return this.projectsService.create(data);
  }

  @Get()
  findAll(@ZodQuery(paginationQuerySchema) query: TParsedPaginationQuery) {
    return this.projectsService.findAll(query);
  }

  @Get('recent')
  findRecent() {
    return this.projectsService.findRecent();
  }

  @Get(':projectId/scripts')
  findProjectScripts(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.projectsService.findScripts(projectId);
  }

  @Get('dev-servers')
  findAllDevServers() {
    return this.devServersService.findAll();
  }

  @Get(':projectId/dev-servers')
  findProjectDevServers(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.devServersService.findAllByProject(projectId);
  }

  @Post(':projectId/dev-servers')
  startDevServer(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(startDevServerPayloadSchema)
    data: TStartDevServerPayload,
  ) {
    return this.devServersService.start(projectId, data);
  }

  @Post(':projectId/dev-servers/:serverId/stop')
  stopDevServer(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('serverId') serverId: string,
  ) {
    return this.devServersService.stop(projectId, serverId);
  }

  @Post(':projectId/dev-servers/:serverId/restart')
  restartDevServer(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('serverId') serverId: string,
  ) {
    return this.devServersService.restart(projectId, serverId);
  }

  @Delete(':projectId/dev-servers/:serverId')
  removeDevServer(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('serverId') serverId: string,
  ) {
    return this.devServersService.remove(projectId, serverId);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.findOne(id);
  }

  @Post(':id/open')
  markAsOpened(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.markAsOpened(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @ZodBody(updateProjectPayloadSchema)
    data: TUpdateProjectPayload,
  ) {
    return this.projectsService.update(id, data);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.remove(id);
  }
}
