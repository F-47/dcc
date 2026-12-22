import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { EnvFilesController } from './env-files.controller.js';
import { EnvFilesService } from './env-files.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [EnvFilesController],
  providers: [EnvFilesService],
})
export class EnvFilesModule {}
