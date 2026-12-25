import { Module } from '@nestjs/common';
import { AgentTerminalsModule } from '../agent-terminals/agent-terminals.module.js';
import { SshServersController } from './ssh-servers.controller.js';
import { SshServersService } from './ssh-servers.service.js';

@Module({
  imports: [AgentTerminalsModule],
  controllers: [SshServersController],
  providers: [SshServersService],
})
export class SshServersModule {}
