import {
  type TChooseSshKeyPayload,
  type TDeleteSshKeyQuery,
  type TDiscoverSsh,
  type TGitAccountKey,
  type TTrustSshHostPayload,
  chooseSshKeySchema,
  deleteSshKeyQuerySchema,
  discoverSshSchema,
  gitAccountKeySchema,
  trustSshHostSchema,
} from '@deveye/shared';
import { Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common';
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

  @Delete()
  deleteFile(@ZodQuery(deleteSshKeyQuerySchema) query: TDeleteSshKeyQuery) {
    return this.gitSshKeysService.deleteFile(query);
  }

  // Contacts the sites, so it only runs when the user asks for it.
  @Post('discover')
  @HttpCode(200)
  discover(@ZodBody(discoverSshSchema) data: TDiscoverSsh) {
    return this.gitSshKeysService.discover(data);
  }

  @Get('sites')
  findSites() {
    return this.gitSshKeysService.findSites();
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

  @Post('account/forget-host')
  forgetHost(@ZodBody(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.forgetHost(key);
  }

  @Get('account/usage')
  findUsage(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.findUsage(key);
  }

  @Delete('account')
  forget(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitSshKeysService.forget(key);
  }
}
