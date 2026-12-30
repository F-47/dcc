import {
  type TSelectGitAccountPayload,
  type TSwitchRemoteProtocolPayload,
  selectGitAccountSchema,
  switchRemoteProtocolSchema,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { ProjectGitAccountService } from './project-git-account.service.js';

@Controller('projects/:projectId/git/account')
export class ProjectGitAccountController {
  constructor(
    private readonly projectGitAccountService: ProjectGitAccountService,
  ) {}

  @Get()
  find(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.projectGitAccountService.find(projectId);
  }

  @Put()
  select(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(selectGitAccountSchema) data: TSelectGitAccountPayload,
  ) {
    return this.projectGitAccountService.select(projectId, data);
  }

  @Delete()
  reset(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.projectGitAccountService.reset(projectId);
  }

  @Put('remote')
  switchRemoteProtocol(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(switchRemoteProtocolSchema) data: TSwitchRemoteProtocolPayload,
  ) {
    return this.projectGitAccountService.switchRemoteProtocol(projectId, data);
  }

  @Post('check')
  check(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.projectGitAccountService.check(projectId);
  }
}
