import { changeUiWithAiSchema, type TChangeUiWithAi } from '@dcc/shared';
import { Controller, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { UiConfigService } from './ui-config.service.js';

@Controller('ui-config')
export class UiConfigController {
  constructor(private readonly uiConfigService: UiConfigService) {}

  @Post('change-with-ai')
  changeWithAi(@ZodBody(changeUiWithAiSchema) data: TChangeUiWithAi) {
    return this.uiConfigService.changeWithAi(data);
  }
}
