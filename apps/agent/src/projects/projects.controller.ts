import {
  type TPaginationQuery,
  type TCreateProjectPayload,
  type TUpdateProjectPayload,
  type TParsedPaginationQuery,
  paginationQuerySchema,
} from '@dcc/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ZodQuery } from '../common/decorators/zod-query.decorator.js';
import { ProjectsService } from './projects.service.js';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(@Body() data: TCreateProjectPayload) {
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

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(+id);
  }

  @Post(':id/open')
  markAsOpened(@Param('id') id: string) {
    return this.projectsService.markAsOpened(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() data: TUpdateProjectPayload) {
    return this.projectsService.update(+id, data);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.projectsService.remove(+id);
  }
}
