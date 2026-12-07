import { Module } from '@nestjs/common';
import { GitCommands } from './git.commands.js';
import { GitConfigService } from './git-config.service.js';
import { GitConfigReleaseService } from './git-config-release.service.js';

@Module({
  providers: [GitCommands, GitConfigService, GitConfigReleaseService],
  exports: [GitCommands, GitConfigService, GitConfigReleaseService],
})
export class GitCommandsModule {}
