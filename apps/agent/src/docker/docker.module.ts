import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { DockerController } from './docker.controller.js';
import { DockerService } from './docker.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [DockerController],
  providers: [DockerService],
  exports: [DockerService],
})
export class DockerModule {}
