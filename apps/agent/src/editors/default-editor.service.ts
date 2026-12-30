import {
  editorIdSchema,
  type TEditorId,
  type TEditorSettings,
} from '@deveye/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { findInstalledEditors } from './installed-editors.js';

const KEY = 'defaultEditor';

@Injectable()
export class DefaultEditorService {
  constructor(private readonly prisma: PrismaService) {}

  async find(): Promise<TEditorId | null> {
    const setting = await this.prisma.setting.findUnique({
      where: { key: KEY },
    });

    return editorIdSchema.safeParse(setting?.value).data ?? null;
  }

  async findSettings(): Promise<TEditorSettings> {
    const [installed, saved] = await Promise.all([
      findInstalledEditors(),
      this.find(),
    ]);
    const editors = installed.map(({ id, name }) => ({ id, name }));

    return {
      editors,
      default: editors.some(({ id }) => id === saved) ? saved : null,
    };
  }

  async set(editor: TEditorId | null): Promise<TEditorSettings> {
    if (editor === null) {
      await this.prisma.setting.deleteMany({ where: { key: KEY } });

      return this.findSettings();
    }

    const { editors } = await this.findSettings();

    if (!editors.some(({ id }) => id === editor)) {
      throw new NotFoundException(
        'This editor is not installed on this computer.',
      );
    }

    // Projects remember the last editor used, which would otherwise hide the new default.
    await this.prisma.$transaction([
      this.prisma.setting.upsert({
        where: { key: KEY },
        create: { key: KEY, value: editor },
        update: { value: editor },
      }),
      this.prisma.project.updateMany({ data: { editor: null } }),
    ]);

    return { editors, default: editor };
  }
}
