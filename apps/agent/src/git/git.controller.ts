import { gitCommitsQuerySchema, type TGitCommitsQuery } from '@deveye/shared';
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ZodQuery } from '../common/decorators/zod-validation.decorator.js';
import { GitService } from './git.service.js';

@Controller('projects/:projectId/git')
export class GitController {
  constructor(private readonly gitService: GitService) {}

  @Get('overview')
  overview(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.gitService.overview(projectId);
  }

  @Get('status')
  status(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.gitService.status(projectId);
  }

  @Get('branches')
  branches(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.gitService.branches(projectId);
  }

  @Get('commits')
  commits(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(gitCommitsQuerySchema) query: TGitCommitsQuery,
  ) {
    return this.gitService.commits(projectId, query);
  }
}
