import { lookNameSchema, type TUiConfig, type TUiLook } from '@deveye/shared';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { readText, writeText } from '../common/text-file.js';
import { parseUiConfig } from './ui-config.parse.js';

type TLook = Omit<TUiConfig, '$schema' | 'commands' | 'shortcuts'>;

type TSavedLooks = { looks: TUiLook[]; mistakes: string[] };

export function lookOf(config: TUiConfig): TLook {
  const look = { ...config };
  delete look.$schema;
  delete look.commands;
  delete look.shortcuts;
  return look;
}

export async function findLooks(
  folder: string,
  config: TUiConfig,
): Promise<TSavedLooks> {
  const current = lookOf(config);
  const looks: TUiLook[] = [];
  const mistakes: string[] = [];

  for (const file of (await readdir(folder)).sort()) {
    if (!file.endsWith('.json')) continue;

    const name = file.slice(0, -'.json'.length);
    if (lookNameSchema.safeParse(name).data !== name) {
      mistakes.push(`${file}: use letters, numbers, spaces and dashes`);
      continue;
    }

    const text = await readText(join(folder, file)).catch(() => null);
    if (text === null) {
      mistakes.push(`${file}: can't be read`);
      continue;
    }

    const parsed = parseUiConfig(text);
    if (parsed.error !== null) {
      mistakes.push(`${file}: ${parsed.error}`);
      continue;
    }

    const { colors } = parsed.config;
    looks.push({
      name,
      color: colors?.dark?.primary ?? colors?.light?.primary ?? null,
      isActive: isDeepStrictEqual(lookOf(parsed.config), current),
    });
  }

  return { looks, mistakes };
}

export async function readLook(
  folder: string,
  name: string,
): Promise<TLook | null> {
  const text = await readText(lookFile(folder, name));
  const config = text === null ? null : parseUiConfig(text).config;
  return config && lookOf(config);
}

export function writeLook(
  folder: string,
  name: string,
  config: TUiConfig,
): Promise<void> {
  return writeText(lookFile(folder, name), toJson(lookOf(config)));
}

export function removeLook(folder: string, name: string): Promise<void> {
  return rm(lookFile(folder, name), { force: true });
}

export function toJson(value: object): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function lookFile(folder: string, name: string): string {
  return join(folder, `${name}.json`);
}
