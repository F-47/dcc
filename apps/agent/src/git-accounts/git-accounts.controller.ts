import {
  type TGitAccountKey,
  type TManualGitAccountPayload,
  type TRemoveGitLoginQuery,
  type TSetGitAccountIdentityPayload,
  gitAccountKeySchema,
  manualGitAccountSchema,
  removeGitLoginQuerySchema,
  setGitAccountIdentitySchema,
} from '@deveye/shared';
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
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
    this.gitLoginsService.forgetFinishedSearch();

    return this.gitAccountsService.findAll();
  }

  @Post()
  add(@ZodBody(manualGitAccountSchema) data: TManualGitAccountPayload) {
    return this.gitAccountsService.add(data);
  }

  @Put()
  update(
    @ZodQuery(gitAccountKeySchema) key: TGitAccountKey,
    @ZodBody(manualGitAccountSchema) data: TManualGitAccountPayload,
  ) {
    return this.gitAccountsService.update(key, data);
  }

  @Delete()
  remove(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitAccountsService.remove(key);
  }

  @Get('identity-options')
  findIdentityOptions(@ZodQuery(gitAccountKeySchema) key: TGitAccountKey) {
    return this.gitAccountsService.findIdentityOptions(key);
  }

  @Get('global')
  findGlobal() {
    this.gitLoginsService.forgetFinishedSearch();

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
