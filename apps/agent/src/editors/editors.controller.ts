import {
  openFileInEditorSchema,
  openInEditorSchema,
  type TOpenFileInEditorPayload,
  type TOpenInEditorPayload,
} from '@deveye/shared';
import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { EditorsService } from './editors.service.js';
import { ProjectWebLinksService } from './project-web-links.service.js';

@Controller('projects/:projectId/editors')
export class EditorsController {
  constructor(
    private readonly editorsService: EditorsService,
    private readonly webLinksService: ProjectWebLinksService,
  ) {}

  @Get()
  findForProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.editorsService.findForProject(projectId);
  }

  @Post('open')
  open(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(openInEditorSchema) data: TOpenInEditorPayload,
  ) {
    return this.editorsService.open(projectId, data);
  }

  @Post('open-file')
  openFile(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(openFileInEditorSchema) data: TOpenFileInEditorPayload,
  ) {
    return this.editorsService.openFile(projectId, data);
  }

  @Get('web-links')
  findWebLinks(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.webLinksService.findForProject(projectId);
  }

  @Post('terminal')
  openTerminal(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.editorsService.openTerminal(projectId);
  }
}
