import { Module } from '@nestjs/common';
import { AgentTerminalsModule } from '../agent-terminals/agent-terminals.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { SshPromptsController } from './ssh-prompts.controller.js';
import { SshPromptsGateway } from './ssh-prompts.gateway.js';
import { SshPromptsService } from './ssh-prompts.service.js';
import { SshServersController } from './ssh-servers.controller.js';
import { SshServersService } from './ssh-servers.service.js';

@Module({
  imports: [AgentTerminalsModule, AuthModule],
  controllers: [SshServersController, SshPromptsController],
  providers: [SshServersService, SshPromptsService, SshPromptsGateway],
})
export class SshServersModule {}
