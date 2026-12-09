import {
  subagentCopySchema,
  subagentCreateSchema,
  type TSubagentCopy,
  type TSubagentCreate,
} from '@dcc/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ZodBody } from '../../common/decorators/zod-validation.decorator.js';
import { listAgentModels } from './agent-models.js';
import { AgentsService } from './agents.service.js';

@Controller()
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Get('ai/agent-models')
  listModels() {
    return listAgentModels();
  }

  @Get('ai/agents')
  findGlobal() {
    return this.agentsService.findAll();
  }

  @Post('ai/agents')
  createGlobal(@ZodBody(subagentCreateSchema) body: TSubagentCreate) {
    return this.agentsService.create(body);
  }

  @Get('ai/agents/:agentId')
  findGlobalOne(@Param('agentId') agentId: string) {
    return this.agentsService.findOne(agentId);
  }

  @Post('ai/agents/:agentId/copies')
  copyGlobal(
    @Param('agentId') agentId: string,
    @ZodBody(subagentCopySchema) body: TSubagentCopy,
  ) {
    return this.agentsService.copy(agentId, body);
  }

  @Delete('ai/agents/:agentId')
  removeGlobal(@Param('agentId') agentId: string) {
    return this.agentsService.remove(agentId);
  }

  @Get('projects/:projectId/ai/agents')
  findProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.agentsService.findAll(projectId);
  }

  @Post('projects/:projectId/ai/agents')
  createProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(subagentCreateSchema) body: TSubagentCreate,
  ) {
    return this.agentsService.create(body, projectId);
  }

  @Get('projects/:projectId/ai/agents/:agentId')
  findProjectOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('agentId') agentId: string,
  ) {
    return this.agentsService.findOne(agentId, projectId);
  }

  @Post('projects/:projectId/ai/agents/:agentId/copies')
  copyProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('agentId') agentId: string,
    @ZodBody(subagentCopySchema) body: TSubagentCopy,
  ) {
    return this.agentsService.copy(agentId, body, projectId);
  }

  @Delete('projects/:projectId/ai/agents/:agentId')
  removeProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('agentId') agentId: string,
  ) {
    return this.agentsService.remove(agentId, projectId);
  }
}
