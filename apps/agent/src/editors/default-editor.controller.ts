import {
  setDefaultEditorSchema,
  type TSetDefaultEditorPayload,
} from '@deveye/shared';
import { Controller, Get, Put } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { DefaultEditorService } from './default-editor.service.js';

@Controller('editors')
export class DefaultEditorController {
  constructor(private readonly defaultEditorService: DefaultEditorService) {}

  @Get()
  findSettings() {
    return this.defaultEditorService.findSettings();
  }

  @Put('default')
  set(@ZodBody(setDefaultEditorSchema) { editor }: TSetDefaultEditorPayload) {
    return this.defaultEditorService.set(editor);
  }
}
