import {
  type TChooseSshKeyPayload,
  type TGitAccountKey,
  chooseSshKeySchema,
  gitAccountKeySchema,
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

  @Delete('account')
  forget(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.forget(key);
  }
}
