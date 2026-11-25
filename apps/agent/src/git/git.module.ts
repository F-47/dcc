import { Module } from '@nestjs/common';
import { GitService } from './git.service.js';
import { GitController } from './git.controller.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { GitCommandsModule } from './git-commands.module.js';

@Module({
  imports: [ProjectsModule, GitCommandsModule],
  controllers: [GitController],
  providers: [GitService],
  exports: [GitService, GitCommandsModule],
})
export class GitModule {}
