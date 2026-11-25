import { Module } from '@nestjs/common';
import { GitAccountsModule } from '../git-accounts/git-accounts.module.js';
import { GitModule } from '../git/git.module.js';
import { GitConfigService } from './git-config.service.js';
import { GitRemotesService } from './git-remotes.service.js';
import { ProjectGitAccountController } from './project-git-account.controller.js';
import { ProjectGitAccountService } from './project-git-account.service.js';

@Module({
  imports: [GitModule, GitAccountsModule],
  controllers: [ProjectGitAccountController],
  providers: [ProjectGitAccountService, GitConfigService, GitRemotesService],
})
export class ProjectGitAccountModule {}
