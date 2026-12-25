import { Module } from '@nestjs/common';
import { SshServersController } from './ssh-servers.controller.js';
import { SshServersService } from './ssh-servers.service.js';

@Module({
  controllers: [SshServersController],
  providers: [SshServersService],
})
export class SshServersModule {}
