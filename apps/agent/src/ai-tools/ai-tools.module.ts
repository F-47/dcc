import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { AiToolsController } from './ai-tools.controller.js';
import { AiToolsService } from './ai-tools.service.js';
import { SkillUsageService } from './skill-usage.service.js';
import { SkillsController } from './skills.controller.js';
import { SkillsService } from './skills.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [AiToolsController, SkillsController],
  providers: [AiToolsService, SkillsService, SkillUsageService],
})
export class AiToolsModule {}
