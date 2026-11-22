import {
  type TCreateProjectPayload,
  type TParsedPaginationQuery,
  type TUpdateProjectPayload,
  createProjectPayloadSchema,
  paginationQuerySchema,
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
import { ProjectsService } from './projects.service.js';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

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
