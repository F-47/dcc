import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { PermissionsService } from './permissions.service.js';

@Controller('projects/:projectId/ai/permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  findForProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.permissionsService.findForProject(projectId);
  }
}
