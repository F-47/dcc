import {
  runUiCommandSchema,
  uiCommandIdSchema,
  type TRunUiCommand,
} from '@deveye/shared';
import { Controller, Param, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { UiCommandsService } from './ui-commands.service.js';

@Controller('ui-commands')
export class UiCommandsController {
  constructor(private readonly uiCommandsService: UiCommandsService) {}

  @Post(':commandId/run')
  run(
    @Param('commandId', new ZodValidationPipe(uiCommandIdSchema))
    commandId: string,
    @ZodBody(runUiCommandSchema) data: TRunUiCommand,
  ) {
    return this.uiCommandsService.run(commandId, data);
  }
}
