import { lookNameSchema, type TUiConfig, type TUiLook } from '@deveye/shared';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { readText, writeText } from '../common/text-file.js';
import { parseUiConfig } from './ui-config.parse.js';
import { findCssMistake } from './ui-css.js';

type TLook = Omit<TUiConfig, '$schema' | 'commands' | 'shortcuts'>;

type TLookWithCss = { look: TLook; css: string };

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
  css: string,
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

    const lookCss = await readCss(folder, name).catch(() => null);
    const cssMistake =
      lookCss === null ? "can't be read" : findCssMistake(lookCss);
    if (cssMistake) {
      mistakes.push(`${name}.css: ${cssMistake}`);
      continue;
    }

    const { colors } = parsed.config;
    looks.push({
      name,
      color: colors?.dark?.primary ?? colors?.light?.primary ?? null,
      isActive:
        lookCss === css && isDeepStrictEqual(lookOf(parsed.config), current),
    });
  }

  return { looks, mistakes };
}

export async function readLook(
  folder: string,
  name: string,
): Promise<TLookWithCss | null> {
  const text = await readText(lookFile(folder, name));
  const config = text === null ? null : parseUiConfig(text).config;
  if (!config) return null;

  const css = await readCss(folder, name);
  return findCssMistake(css) ? null : { look: lookOf(config), css };
}

export async function writeLook(
  folder: string,
  name: string,
  config: TUiConfig,
  css: string,
): Promise<void> {
  await writeCss(cssFile(folder, name), css);
  await writeText(lookFile(folder, name), toJson(lookOf(config)));
}

export async function removeLook(folder: string, name: string): Promise<void> {
  await rm(lookFile(folder, name), { force: true });
  await rm(cssFile(folder, name), { force: true });
}

export function writeCss(file: string, css: string): Promise<void> {
  return css ? writeText(file, css) : rm(file, { force: true });
}

export function toJson(value: object): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

async function readCss(folder: string, name: string): Promise<string> {
  return (await readText(cssFile(folder, name))) ?? '';
}

function cssFile(folder: string, name: string): string {
  return join(folder, `${name}.css`);
}

function lookFile(folder: string, name: string): string {
  return join(folder, `${name}.json`);
}
