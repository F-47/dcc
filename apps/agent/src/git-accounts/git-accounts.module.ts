import { Module } from '@nestjs/common';
import { GitAccountsController } from './git-accounts.controller.js';
import { GitAccountsService } from './git-accounts.service.js';
import { GitLoginsService } from './logins/git-logins.service.js';

@Module({
  controllers: [GitAccountsController],
  providers: [GitAccountsService, GitLoginsService],
  exports: [GitAccountsService],
})
export class GitAccountsModule {}
