import {
  type TAddProjectAppPayload,
  type TCreateProjectPayload,
  type TParsedProjectsQuery,
  type TUpdateProjectAppPayload,
  type TUpdateProjectPayload,
  addProjectAppPayloadSchema,
  createProjectPayloadSchema,
  projectsQuerySchema,
  updateProjectAppPayloadSchema,
  updateProjectPayloadSchema,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { withFolderState } from './project-path.js';
import { ProjectsService } from './projects.service.js';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post('select-folder')
  selectFolder(
    @Res({ passthrough: true }) response: Response,
    @Query('projectId', new ParseIntPipe({ optional: true }))
    projectId?: number,
  ) {
    const controller = new AbortController();
    response.once('close', () => controller.abort());

    return this.projectsService.selectFolder(controller.signal, projectId);
  }

  @Post()
  create(
    @ZodBody(createProjectPayloadSchema)
    data: TCreateProjectPayload,
  ) {
    return this.projectsService.create(data);
  }

  @Get()
  findAll(@ZodQuery(projectsQuerySchema) query: TParsedProjectsQuery) {
    return this.projectsService.findAll(query);
  }

  @Get('groups')
  findGroups() {
    return this.projectsService.findGroups();
  }

  @Get('recent')
  findRecent() {
    return this.projectsService.findRecent();
  }

  @Get(':projectId/scripts')
  findProjectScripts(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.projectsService.findScripts(projectId);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return withFolderState(await this.projectsService.findOne(id));
  }

  @Post(':id/open')
  markAsOpened(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.markAsOpened(id);
  }

  @Post(':id/open-folder')
  openFolder(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.openFolder(id);
  }

  @Post(':id/scan')
  scan(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.scan(id);
  }

  @Post(':id/apps')
  addApp(
    @Param('id', ParseIntPipe) id: number,
    @ZodBody(addProjectAppPayloadSchema) { folder }: TAddProjectAppPayload,
  ) {
    return this.projectsService.addApp(id, folder);
  }

  @Patch(':id/apps')
  updateApp(
    @Param('id', ParseIntPipe) id: number,
    @ZodBody(updateProjectAppPayloadSchema) data: TUpdateProjectAppPayload,
  ) {
    return this.projectsService.updateApp(id, data);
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
