import { Module } from '@nestjs/common';
import { EditorsModule } from '../editors/editors.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { SubagentsController } from './subagents/subagents.controller.js';
import { SubagentsService } from './subagents/subagents.service.js';
import { AiToolsController } from './ai-tools.controller.js';
import { AiToolsService } from './ai-tools.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { MemoryController } from './memory/memory.controller.js';
import { MemoryService } from './memory/memory.service.js';
import { DefaultsController } from './defaults/defaults.controller.js';
import { DefaultsService } from './defaults/defaults.service.js';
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
  imports: [EditorsModule, ProjectsModule],
  controllers: [
    AiToolsController,
    DefaultsController,
    SubagentsController,
    McpController,
    MemoryController,
    PermissionsController,
    SkillsController,
    WorkflowsController,
  ],
  providers: [
    SubagentsService,
    AiToolsService,
    AiUsageService,
    DefaultsService,
    McpService,
    MemoryService,
    PermissionsService,
    SkillsService,
    SkillUsageService,
    WorkflowsService,
  ],
})
export class AiToolsModule {}
