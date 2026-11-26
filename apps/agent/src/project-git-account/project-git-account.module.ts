import { Module } from '@nestjs/common';
import { GitAccountsModule } from '../git-accounts/git-accounts.module.js';
import { GitModule } from '../git/git.module.js';
import { GitSshKeysModule } from '../git-ssh-keys/git-ssh-keys.module.js';
import { GitRemotesService } from './git-remotes.service.js';
import { ProjectGitAccountController } from './project-git-account.controller.js';
import { ProjectGitAccountService } from './project-git-account.service.js';

@Module({
  imports: [GitModule, GitAccountsModule, GitSshKeysModule],
  controllers: [ProjectGitAccountController],
  providers: [ProjectGitAccountService, GitRemotesService],
  exports: [GitRemotesService],
})
export class ProjectGitAccountModule {}
