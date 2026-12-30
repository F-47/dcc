import { desktopAlertSchema, type TDesktopAlert } from '@deveye/shared';
import { Controller, HttpCode, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { IS_DESKTOP } from '../config/app-mode.js';
import { tellDesktop } from './desktop-messages.js';

@Controller('desktop')
export class DesktopController {
  @Post('alerts')
  @HttpCode(200)
  showAlert(@ZodBody(desktopAlertSchema) alert: TDesktopAlert) {
    if (IS_DESKTOP) tellDesktop({ alert });

    return { isShown: IS_DESKTOP };
  }
}
