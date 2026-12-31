import { modIdSchema } from '@deveye/shared';
import { Controller, Delete, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { UiConfigService } from './ui-config.service.js';
import { MOD_PAGE_POLICY, toModPage } from './ui-mod-page.js';

@Controller('ui-mods')
export class UiModsController {
  constructor(private readonly uiConfigService: UiConfigService) {}

  // A frame can't send the token. The page is only the mod's own code, without any data.
  @Public()
  @Get(':id/page')
  async page(
    @Param('id', new ZodValidationPipe(modIdSchema)) id: string,
    @Res() response: Response,
  ) {
    const { html, place } = await this.uiConfigService.readMod(id);

    response
      .setHeader('Content-Security-Policy', MOD_PAGE_POLICY)
      .setHeader('Cache-Control', 'no-store')
      .type('html')
      .send(toModPage(html, place));
  }

  @Delete(':id')
  remove(@Param('id', new ZodValidationPipe(modIdSchema)) id: string) {
    return this.uiConfigService.removeMod(id);
  }
}
