import {
  type TChooseSshKeyPayload,
  type TGitAccountKey,
  type TTrustSshHostPayload,
  chooseSshKeySchema,
  gitAccountKeySchema,
  trustSshHostSchema,
} from '@dcc/shared';
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { GitSshKeysService } from './git-ssh-keys.service.js';

@Controller('git-ssh-keys')
export class GitSshKeysController {
  constructor(private readonly gitSshKeysService: GitSshKeysService) {}

  @Get()
  findFiles() {
    return this.gitSshKeysService.findFiles();
  }

  @Get('account')
  findForAccount(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.findForAccount(key);
  }

  @Post('account')
  generate(@ZodBody(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.generate(key);
  }

  @Put('account')
  choose(@ZodBody(chooseSshKeySchema) data: TChooseSshKeyPayload) {
    return this.gitSshKeysService.choose(data);
  }

  @Post('account/check')
  check(@ZodBody(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.check(key);
  }

  @Post('account/trust-host')
  trustHost(@ZodBody(trustSshHostSchema) data: TTrustSshHostPayload) {
    return this.gitSshKeysService.trustHost(data);
  }

  @Delete('account')
  forget(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.forget(key);
  }
}
