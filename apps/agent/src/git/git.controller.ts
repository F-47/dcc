import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { GitService } from './git.service.js';

@Controller('projects/:projectId/git')
export class GitController {
  constructor(private readonly gitService: GitService) {}

  @Get('status')
  status(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.gitService.status(projectId);
  }

  @Get('branches')
  branches(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.gitService.branches(projectId);
  }

  @Get('commits')
  commits(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.gitService.commits(projectId);
  }
}
