import { Module } from '@nestjs/common';
import { ProjectsService } from './projects.service.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectMetadataModule } from './project-metadata/project-metadata.module.js';
import { DevServersService } from './dev-servers/dev-servers.service.js';

@Module({
  imports: [ProjectMetadataModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, DevServersService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
