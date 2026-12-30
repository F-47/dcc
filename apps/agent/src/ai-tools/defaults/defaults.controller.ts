import {
  aiChoiceSchema,
  aiTaskSchema,
  type TAiChoice,
  type TAiTask,
} from '@deveye/shared';
import { Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ZodBody } from '../../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { DefaultsService } from './defaults.service.js';

@Controller('ai/defaults')
export class DefaultsController {
  constructor(private readonly defaultsService: DefaultsService) {}

  @Get()
  findAll() {
    return this.defaultsService.findAll();
  }

  @Put(':task')
  set(
    @Param('task', new ZodValidationPipe(aiTaskSchema)) task: TAiTask,
    @ZodBody(aiChoiceSchema) choice: TAiChoice,
  ) {
    return this.defaultsService.set(task, choice);
  }

  @Delete(':task')
  clear(@Param('task', new ZodValidationPipe(aiTaskSchema)) task: TAiTask) {
    return this.defaultsService.clear(task);
  }
}
