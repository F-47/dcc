import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { AgentTerminalsController } from './agent-terminals.controller.js';
import { AgentTerminalsGateway } from './agent-terminals.gateway.js';
import { AgentTerminalsService } from './agent-terminals.service.js';
import { TerminalAlertsService } from './alerts/terminal-alerts.service.js';

@Module({
  imports: [AuthModule, ProjectsModule],
  controllers: [AgentTerminalsController],
  providers: [
    AgentTerminalsService,
    TerminalAlertsService,
    AgentTerminalsGateway,
  ],
  exports: [AgentTerminalsService, TerminalAlertsService],
})
export class AgentTerminalsModule {}
