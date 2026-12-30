import {
  aiWorkflowCopySchema,
  aiWorkflowCreateSchema,
  aiWorkflowToolSchema,
  aiWorkflowUpdateSchema,
  type TAiWorkflowCopy,
  type TAiWorkflowCreate,
  type TAiWorkflowTool,
  type TAiWorkflowUpdate,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ZodBody } from '../../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { WorkflowsService } from './workflows.service.js';

const toolPipe = new ZodValidationPipe(aiWorkflowToolSchema);

@Controller()
export class WorkflowsController {
  constructor(private readonly workflowsService: WorkflowsService) {}

  @Get('ai/workflows')
  findGlobal() {
    return this.workflowsService.findAll();
  }

  @Post('ai/workflows')
  createGlobal(@ZodBody(aiWorkflowCreateSchema) body: TAiWorkflowCreate) {
    return this.workflowsService.create(body);
  }

  @Post('ai/workflows/:name/copies')
  copyGlobal(
    @Param('name') name: string,
    @ZodBody(aiWorkflowCopySchema) body: TAiWorkflowCopy,
  ) {
    return this.workflowsService.copy(name, body);
  }

  @Put('ai/workflows/:name')
  updateGlobal(
    @Param('name') name: string,
    @Query('tool', toolPipe) tool: TAiWorkflowTool,
    @ZodBody(aiWorkflowUpdateSchema) body: TAiWorkflowUpdate,
  ) {
    return this.workflowsService.update(name, tool, body);
  }

  @Delete('ai/workflows/:name')
  async removeGlobal(
    @Param('name') name: string,
    @Query('tool', toolPipe) tool: TAiWorkflowTool,
  ) {
    return { trashedTo: await this.workflowsService.remove(name, tool) };
  }

  @Get('projects/:projectId/ai/workflows')
  findProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.workflowsService.findAll(projectId);
  }

  @Post('projects/:projectId/ai/workflows')
  createProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(aiWorkflowCreateSchema) body: TAiWorkflowCreate,
  ) {
    return this.workflowsService.create(body, projectId);
  }

  @Post('projects/:projectId/ai/workflows/:name/copies')
  copyProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('name') name: string,
    @ZodBody(aiWorkflowCopySchema) body: TAiWorkflowCopy,
  ) {
    return this.workflowsService.copy(name, body, projectId);
  }

  @Put('projects/:projectId/ai/workflows/:name')
  updateProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('name') name: string,
    @Query('tool', toolPipe) tool: TAiWorkflowTool,
    @ZodBody(aiWorkflowUpdateSchema) body: TAiWorkflowUpdate,
  ) {
    return this.workflowsService.update(name, tool, body, projectId);
  }

  @Delete('projects/:projectId/ai/workflows/:name')
  async removeProject(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('name') name: string,
    @Query('tool', toolPipe) tool: TAiWorkflowTool,
  ) {
    return {
      trashedTo: await this.workflowsService.remove(name, tool, projectId),
    };
  }
}
