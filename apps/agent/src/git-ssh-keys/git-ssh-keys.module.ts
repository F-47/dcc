import { Module } from '@nestjs/common';
import { GitCommandsModule } from '../git/git-commands.module.js';
import { GitAccountsModule } from '../git-accounts/git-accounts.module.js';
import { GitSshKeysController } from './git-ssh-keys.controller.js';
import { GitSshKeysService } from './git-ssh-keys.service.js';

@Module({
  imports: [GitAccountsModule, GitCommandsModule],
  controllers: [GitSshKeysController],
  providers: [GitSshKeysService],
  exports: [GitSshKeysService],
})
export class GitSshKeysModule {}
