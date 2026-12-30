import { Module } from '@nestjs/common';
import { AgentTerminalsModule } from '../agent-terminals/agent-terminals.module.js';
import { GitModule } from '../git/git.module.js';
import { ProjectGitAccountModule } from '../project-git-account/project-git-account.module.js';
import { IssueSyncService } from './issue-sync.service.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodoTaskService } from './todo-task.service.js';
import { TodosService } from './todos.service.js';
import { TodosController } from './todos.controller.js';

@Module({
  imports: [AgentTerminalsModule, GitModule, ProjectGitAccountModule],
  controllers: [TodosController],
  providers: [
    TodosService,
    TodoIssuesService,
    IssueSyncService,
    TodoTaskService,
  ],
  exports: [TodosService, IssueSyncService],
})
export class TodosModule {}
