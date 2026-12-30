import {
  aliasSchema,
  aliasShellPayloadSchema,
  type TAlias,
  type TAliasShellPayload,
} from '@deveye/shared';
import { Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { AliasesService } from './aliases.service.js';

@Controller('aliases')
export class AliasesController {
  constructor(private readonly aliasesService: AliasesService) {}

  @Get()
  findAll() {
    return this.aliasesService.findAll();
  }

  @Get('existing')
  findExisting() {
    return this.aliasesService.findExisting();
  }

  @Post()
  create(@ZodBody(aliasSchema) alias: TAlias) {
    return this.aliasesService.create(alias);
  }

  @Get(':name/originals')
  findOriginals(@Param('name') name: string) {
    return this.aliasesService.findOriginals(name);
  }

  @Post(':name/migration')
  migrate(@Param('name') name: string) {
    return this.aliasesService.migrate(name);
  }

  @Delete(':name/migration')
  restore(@Param('name') name: string) {
    return this.aliasesService.restore(name);
  }

  @Put('shells/:shellId')
  setShell(
    @Param('shellId') shellId: string,
    @ZodBody(aliasShellPayloadSchema) { isOn }: TAliasShellPayload,
  ) {
    return this.aliasesService.setShell(shellId, isOn);
  }

  @Put(':name')
  update(@Param('name') name: string, @ZodBody(aliasSchema) alias: TAlias) {
    return this.aliasesService.update(name, alias);
  }

  @Delete(':name')
  remove(@Param('name') name: string) {
    return this.aliasesService.remove(name);
  }
}
