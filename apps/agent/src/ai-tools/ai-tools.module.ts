import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { AgentsController } from './agents/agents.controller.js';
import { AgentsService } from './agents/agents.service.js';
import { AiToolsController } from './ai-tools.controller.js';
import { AiToolsService } from './ai-tools.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { MemoryController } from './memory/memory.controller.js';
import { MemoryService } from './memory/memory.service.js';
import { McpController } from './mcp/mcp.controller.js';
import { McpService } from './mcp/mcp.service.js';
import { PermissionsController } from './permissions/permissions.controller.js';
import { PermissionsService } from './permissions/permissions.service.js';
import { SkillUsageService } from './skills/skill-usage.service.js';
import { SkillsController } from './skills/skills.controller.js';
import { SkillsService } from './skills/skills.service.js';
import { WorkflowsController } from './workflows/workflows.controller.js';
import { WorkflowsService } from './workflows/workflows.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [
    AiToolsController,
    AgentsController,
    McpController,
    MemoryController,
    PermissionsController,
    SkillsController,
    WorkflowsController,
  ],
  providers: [
    AgentsService,
    AiToolsService,
    AiUsageService,
    McpService,
    MemoryService,
    PermissionsService,
    SkillsService,
    SkillUsageService,
    WorkflowsService,
  ],
})
export class AiToolsModule {}
