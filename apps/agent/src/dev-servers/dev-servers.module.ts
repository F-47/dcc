import { Module } from '@nestjs/common';
import { AgentTerminalsModule } from '../agent-terminals/agent-terminals.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { DevServersController } from './dev-servers.controller.js';
import { DevServersGateway } from './dev-servers.gateway.js';
import { DevServersService } from './dev-servers.service.js';
import { TestFixService } from './test-fix.service.js';

@Module({
  imports: [AgentTerminalsModule, AuthModule, ProjectsModule],
  controllers: [DevServersController],
  providers: [DevServersService, DevServersGateway, TestFixService],
  exports: [DevServersService],
})
export class DevServersModule {}
