import {
  type TGitAccountKey,
  type TRemoveGitLoginQuery,
  type TSetGitAccountIdentityPayload,
  gitAccountKeySchema,
  removeGitLoginQuerySchema,
  setGitAccountIdentitySchema,
} from '@dcc/shared';
import { Controller, Delete, Get, Put } from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { GitAccountsService } from './git-accounts.service.js';
import { GitLoginsService } from './logins/git-logins.service.js';

@Controller('git-accounts')
export class GitAccountsController {
  constructor(
    private readonly gitAccountsService: GitAccountsService,
    private readonly gitLoginsService: GitLoginsService,
  ) {}

  @Get()
  findAll() {
    return this.gitAccountsService.findAll();
  }

  @Get('identity-options')
  findIdentityOptions(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitAccountsService.findIdentityOptions(key);
  }

  @Get('global')
  findGlobal() {
    return this.gitAccountsService.findGlobal();
  }

  @Put('global')
  setGlobal(@ZodBody(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitAccountsService.setGlobal(key);
  }

  @Put('identity')
  setIdentity(
    @ZodBody(setGitAccountIdentitySchema)
    data: TSetGitAccountIdentityPayload,
  ) {
    return this.gitAccountsService.setIdentity(data);
  }

  @Delete('login')
  removeLogin(
    @ZodQuery(removeGitLoginQuerySchema) query: TRemoveGitLoginQuery,
  ) {
    return this.gitLoginsService.remove(query);
  }
}
