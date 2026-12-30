import {
  aiToolIdSchema,
  subagentCopySchema,
  subagentCreateSchema,
  subagentEffortChangeSchema,
  subagentLimitSchema,
  subagentLimitToolSchema,
  type TAiToolId,
  type TSubagentCopy,
  type TSubagentCreate,
  type TSubagentEffortChange,
  type TSubagentLimitChange,
  type TSubagentLimitTool,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ZodBody } from '../../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { listSubagentLimits, setSubagentLimit } from './subagent-limits.js';
import { listSubagentModels } from './subagent-models.js';
import { SubagentsService } from './subagents.service.js';

@Controller()
export class SubagentsController {
  constructor(private readonly subagentsService: SubagentsService) {}

  @Get('ai/subagent-models/:tool')
  listModels(
    @Param('tool', new ZodValidationPipe(aiToolIdSchema)) tool: TAiToolId,
  ) {
    return listSubagentModels(tool);
  }

  @Get('ai/subagent-limits')
  listLimits() {
    return listSubagentLimits();
  }

  @Put('ai/subagent-limits/:tool')
  setLimit(
    @Param('tool', new ZodValidationPipe(subagentLimitToolSchema))
    tool: TSubagentLimitTool,
    @ZodBody(subagentLimitSchema) { limit }: TSubagentLimitChange,
  ) {
    return setSubagentLimit(tool, limit);
  }

  @Get('ai/subagents')
  findGlobal() {
    return this.subagentsService.findAll();
  }

  @Post('ai/subagents')
  createGlobal(@ZodBody(subagentCreateSchema) body: TSubagentCreate) {
    return this.subagentsService.create(body);
  }

  @Get('ai/subagents/:subagentId')
  findGlobalOne(@Param('subagentId') subagentId: string) {
    return this.subagentsService.findOne(subagentId);
  }

  @Post('ai/subagents/:subagentId/copies')
  copyGlobal(
    @Param('subagentId') subagentId: string,
    @ZodBody(subagentCopySchema) body: TSubagentCopy,
  ) {
    return this.subagentsService.copy(subagentId, body);
  }

  @Put('ai/subagents/:subagentId/effort')
  setGlobalEffort(
    @Param('subagentId') subagentId: string,
    @ZodBody(subagentEffortChangeSchema) body: TSubagentEffortChange,
  ) {
    return this.subagentsService.setEffort(subagentId, body);
  }

  @Delete('ai/subagents/:subagentId')
  removeGlobal(@Param('subagentId') subagentId: string) {
    return this.subagentsService.remove(subagentId);
  }

  @Get('projects/:projectId/ai/subagents')
  findProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.subagentsService.findAll(projectId);
  }

  @Post('projects/:projectId/ai/subagents')
  createProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(subagentCreateSchema) body: TSubagentCreate,
  ) {
    return this.subagentsService.create(body, projectId);
  }

  @Get('projects/:projectId/ai/subagents/:subagentId')
  findProjectOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('subagentId') subagentId: string,
  ) {
    return this.subagentsService.findOne(subagentId, projectId);
  }

  @Post('projects/:projectId/ai/subagents/:subagentId/copies')
  copyProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('subagentId') subagentId: string,
    @ZodBody(subagentCopySchema) body: TSubagentCopy,
  ) {
    return this.subagentsService.copy(subagentId, body, projectId);
  }

  @Put('projects/:projectId/ai/subagents/:subagentId/effort')
  setProjectEffort(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('subagentId') subagentId: string,
    @ZodBody(subagentEffortChangeSchema) body: TSubagentEffortChange,
  ) {
    return this.subagentsService.setEffort(subagentId, body, projectId);
  }

  @Delete('projects/:projectId/ai/subagents/:subagentId')
  removeProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('subagentId') subagentId: string,
  ) {
    return this.subagentsService.remove(subagentId, projectId);
  }
}
