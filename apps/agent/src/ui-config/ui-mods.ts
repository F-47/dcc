import { modIdSchema, uiModSchema, type TUiMod } from '@deveye/shared';
import { parse } from 'jsonc-parser';
import { createHash } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { readText } from '../common/text-file.js';

const MAX_LENGTH = 1_000_000;

type TFoundMods = { mods: TUiMod[]; mistakes: string[] };

export async function findMods(folder: string): Promise<TFoundMods> {
  const entries = await readdir(folder, { withFileTypes: true });
  const mods: TUiMod[] = [];
  const mistakes: string[] = [];

  for (const { name } of entries.filter((entry) => entry.isDirectory())) {
    try {
      mods.push(await readMod(folder, name));
    } catch (error) {
      mistakes.push(`${name}: ${(error as Error).message}`);
    }
  }

  return { mods, mistakes };
}

async function readMod(folder: string, name: string): Promise<TUiMod> {
  const id = modIdSchema.safeParse(name);
  if (!id.success) throw new Error(z.prettifyError(id.error));

  const text = await readText(join(folder, name, 'mod.json'));
  if (text === null) throw new Error('mod.json is missing');

  const settings = uiModSchema.safeParse(parse(text));
  if (!settings.success) {
    throw new Error(`mod.json: ${z.prettifyError(settings.error)}`);
  }

  const html = await readModHtml(folder, name);
  if (html === null) throw new Error('index.html is missing');
  if (html.length > MAX_LENGTH) {
    throw new Error(`index.html: keep it under ${MAX_LENGTH} characters`);
  }

  const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
  return { ...settings.data, id: id.data, version };
}

export function readModHtml(
  folder: string,
  id: string,
): Promise<string | null> {
  return readText(join(folder, id, 'index.html'));
}

export function removeMod(folder: string, id: string): Promise<void> {
  return rm(join(folder, id), { recursive: true, force: true });
}
