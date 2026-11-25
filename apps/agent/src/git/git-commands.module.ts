import { Module } from '@nestjs/common';
import { GitCommands } from './git.commands.js';
import { GitConfigService } from './git-config.service.js';

// Apart from GitModule, because that one depends on projects and projects need these.
@Module({
  providers: [GitCommands, GitConfigService],
  exports: [GitCommands, GitConfigService],
})
export class GitCommandsModule {}
