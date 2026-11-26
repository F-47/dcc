import { Module } from '@nestjs/common';
import { GitCommands } from './git.commands.js';
import { GitConfigService } from './git-config.service.js';

@Module({
  providers: [GitCommands, GitConfigService],
  exports: [GitCommands, GitConfigService],
})
export class GitCommandsModule {}
