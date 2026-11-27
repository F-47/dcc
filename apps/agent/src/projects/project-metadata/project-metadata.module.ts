import { Module } from '@nestjs/common';
import { ProjectMetadataService } from './project-metadata.service.js';

@Module({
  providers: [ProjectMetadataService],
  exports: [ProjectMetadataService],
})
export class ProjectMetadataModule {}
