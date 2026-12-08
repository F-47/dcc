import { Module } from '@nestjs/common';
import { GitModule } from '../git/git.module.js';
import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';

@Module({
  imports: [GitModule],
  controllers: [FilesController],
  providers: [FilesService],
})
export class FilesModule {}
