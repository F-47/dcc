import {
  applyLookSchema,
  changeUiWithAiSchema,
  lookNameSchema,
  saveLookSchema,
  type TApplyLook,
  type TChangeUiWithAi,
  type TSaveLook,
} from '@deveye/shared';
import { Controller, Delete, Param, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { UiConfigService } from './ui-config.service.js';

@Controller('ui-config')
export class UiConfigController {
  constructor(private readonly uiConfigService: UiConfigService) {}

  @Post('change-with-ai')
  changeWithAi(@ZodBody(changeUiWithAiSchema) data: TChangeUiWithAi) {
    return this.uiConfigService.changeWithAi(data);
  }

  @Post('looks')
  saveLook(@ZodBody(saveLookSchema) { name }: TSaveLook) {
    return this.uiConfigService.saveLook(name);
  }

  @Post('looks/apply')
  applyLook(@ZodBody(applyLookSchema) { name }: TApplyLook) {
    return this.uiConfigService.applyLook(name);
  }

  @Delete('looks/:name')
  removeLook(
    @Param('name', new ZodValidationPipe(lookNameSchema)) name: string,
  ) {
    return this.uiConfigService.removeLook(name);
  }
}
