import {
  registryRepoQuerySchema,
  skillInstallSchema,
  skillSearchQuerySchema,
  skillUsageQuerySchema,
  type TRegistryRepoQuery,
  type TSkillInstall,
  type TSkillSearchQuery,
  type TSkillUsageQuery,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../../common/decorators/zod-validation.decorator.js';
import { SkillsService } from './skills.service.js';

@Controller()
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Get('ai/skills')
  findGlobal() {
    return this.skillsService.findGlobal();
  }

  @Get('ai/skills/sync')
  globalSyncPlan() {
    return this.skillsService.syncPlan();
  }

  @Post('ai/skills/sync')
  syncGlobal() {
    return this.skillsService.sync();
  }

  @Post('ai/skills/:skillId/sync')
  syncGlobalOne(@Param('skillId') skillId: string) {
    return this.skillsService.sync(undefined, skillId);
  }

  @Get('ai/skills/usage')
  globalUsage(@ZodQuery(skillUsageQuerySchema) query: TSkillUsageQuery) {
    return this.skillsService.globalUsage(query.fresh);
  }

  @Get('ai/skills/registry')
  searchRegistry(@ZodQuery(skillSearchQuerySchema) query: TSkillSearchQuery) {
    return this.skillsService.searchRegistry(query.q);
  }

  @Get('ai/skills/registry/repo')
  checkRegistryRepo(
    @ZodQuery(registryRepoQuerySchema) query: TRegistryRepoQuery,
  ) {
    return this.skillsService.checkRegistryRepo(query.repo);
  }

  @Post('ai/skills/install')
  installGlobal(@ZodBody(skillInstallSchema) body: TSkillInstall) {
    return this.skillsService.install(body);
  }

  @Get('ai/skills/:skillId')
  findGlobalOne(@Param('skillId') skillId: string) {
    return this.skillsService.findGlobalOne(skillId);
  }

  @Post('ai/skills/:skillId/open-folder')
  @HttpCode(204)
  openGlobalFolder(@Param('skillId') skillId: string) {
    return this.skillsService.openFolder(skillId);
  }

  @Delete('ai/skills/:skillId')
  removeGlobal(@Param('skillId') skillId: string) {
    return this.skillsService.remove(skillId);
  }

  @Get('projects/:projectId/ai')
  findForProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.skillsService.findForProject(projectId);
  }

  @Get('projects/:projectId/ai/usage')
  projectUsage(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(skillUsageQuerySchema) query: TSkillUsageQuery,
  ) {
    return this.skillsService.projectUsage(projectId, query.fresh);
  }

  @Get('projects/:projectId/ai/skills/sync')
  projectSyncPlan(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.skillsService.syncPlan(projectId);
  }

  @Post('projects/:projectId/ai/skills/sync')
  syncProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.skillsService.sync(projectId);
  }

  @Post('projects/:projectId/ai/skills/:skillId/sync')
  syncProjectOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('skillId') skillId: string,
  ) {
    return this.skillsService.sync(projectId, skillId);
  }

  @Post('projects/:projectId/ai/skills/install')
  installProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(skillInstallSchema) body: TSkillInstall,
  ) {
    return this.skillsService.install(body, projectId);
  }

  @Get('projects/:projectId/ai/skills/:skillId')
  findProjectOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('skillId') skillId: string,
  ) {
    return this.skillsService.findProjectOne(projectId, skillId);
  }

  @Post('projects/:projectId/ai/skills/:skillId/open-folder')
  @HttpCode(204)
  openProjectFolder(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('skillId') skillId: string,
  ) {
    return this.skillsService.openFolder(skillId, projectId);
  }

  @Delete('projects/:projectId/ai/skills/:skillId')
  removeProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('skillId') skillId: string,
  ) {
    return this.skillsService.remove(skillId, projectId);
  }
}
