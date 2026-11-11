import { Module } from '@nestjs/common';
import { GitService } from './git.service.js';
import { GitController } from './git.controller.js';
import { ProjectsModule } from '../projects/projects.module.js';

@Module({
  imports: [ProjectsModule],
  controllers: [GitController],
  providers: [GitService],
})
export class GitModule {}
