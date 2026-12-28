import { Module } from '@nestjs/common';
import { AgentTerminalsModule } from '../agent-terminals/agent-terminals.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { UiCommandsController } from './ui-commands.controller.js';
import { UiCommandsService } from './ui-commands.service.js';
import { UiConfigGateway } from './ui-config.gateway.js';
import { UiConfigService } from './ui-config.service.js';

@Module({
  imports: [AgentTerminalsModule, AuthModule, ProjectsModule],
  controllers: [UiCommandsController],
  providers: [UiConfigService, UiConfigGateway, UiCommandsService],
})
export class UiConfigModule {}
