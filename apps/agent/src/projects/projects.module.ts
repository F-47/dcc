import { Module } from '@nestjs/common';
import { ProjectsService } from './projects.service.js';
import { ProjectsController } from './projects.controller.js';
import { GitCommandsModule } from '../git/git-commands.module.js';
import { ProjectMetadataModule } from './project-metadata/project-metadata.module.js';

@Module({
  imports: [ProjectMetadataModule, GitCommandsModule],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
