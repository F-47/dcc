import { Module } from '@nestjs/common';
import { GitModule } from '../git/git.module.js';
import { ProjectGitAccountModule } from '../project-git-account/project-git-account.module.js';
import { IssueSyncService } from './issue-sync.service.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodosService } from './todos.service.js';
import { TodosController } from './todos.controller.js';

@Module({
  imports: [GitModule, ProjectGitAccountModule],
  controllers: [TodosController],
  providers: [TodosService, TodoIssuesService, IssueSyncService],
})
export class TodosModule {}
