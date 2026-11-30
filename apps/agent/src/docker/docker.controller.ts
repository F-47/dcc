import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { DockerService } from './docker.service.js';

@Controller('projects/:projectId/docker')
export class DockerController {
  constructor(private readonly dockerService: DockerService) {}

  @Get()
  overview(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.dockerService.overview(projectId);
  }
}
