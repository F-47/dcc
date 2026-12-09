import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { AgentsController } from './agents/agents.controller.js';
import { AgentsService } from './agents/agents.service.js';
import { AiToolsController } from './ai-tools.controller.js';
import { AiToolsService } from './ai-tools.service.js';
import { AiUsageService } from './ai-usage.service.js';
import { SkillUsageService } from './skills/skill-usage.service.js';
import { SkillsController } from './skills/skills.controller.js';
import { SkillsService } from './skills/skills.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [AiToolsController, AgentsController, SkillsController],
  providers: [
    AgentsService,
    AiToolsService,
    AiUsageService,
    SkillsService,
    SkillUsageService,
  ],
})
export class AiToolsModule {}
