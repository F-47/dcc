import { Module } from '@nestjs/common';
import { GitModule } from '../git/git.module.js';
import { ProjectGitAccountModule } from '../project-git-account/project-git-account.module.js';
import { DefaultEditorController } from './default-editor.controller.js';
import { DefaultEditorService } from './default-editor.service.js';
import { EditorsController } from './editors.controller.js';
import { EditorsService } from './editors.service.js';
import { ProjectWebLinksService } from './project-web-links.service.js';

@Module({
  imports: [GitModule, ProjectGitAccountModule],
  controllers: [EditorsController, DefaultEditorController],
  providers: [EditorsService, DefaultEditorService, ProjectWebLinksService],
  exports: [DefaultEditorService],
})
export class EditorsModule {}
