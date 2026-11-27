import { Module } from '@nestjs/common';
import { GitModule } from '../git/git.module.js';
import { ProjectGitAccountModule } from '../project-git-account/project-git-account.module.js';
import { EditorsController } from './editors.controller.js';
import { EditorsService } from './editors.service.js';
import { ProjectWebLinksService } from './project-web-links.service.js';

@Module({
  imports: [GitModule, ProjectGitAccountModule],
  controllers: [EditorsController],
  providers: [EditorsService, ProjectWebLinksService],
})
export class EditorsModule {}
