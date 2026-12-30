import { BadRequestException } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { parse, stringify } from 'smol-toml';
import { isRecord, type TRecord } from './config-file.js';

type TTomlSetting = {
  table?: string;
  key: string;
  value: string | number | null;
};

// Rewriting the whole file would drop its comments, so this changes one line and keeps the first edit that parses to the wanted result.
export function setTomlValue(text: string, setting: TTomlSetting): string {
  const wanted = parseToml(text);
  if (setting.value === null && !hasSetting(wanted, setting)) return text;
  applySetting(wanted, setting);

  for (const edited of possibleEdits(text, setting)) {
    try {
      if (isDeepStrictEqual(parse(edited), wanted)) return edited;
    } catch {
      continue;
    }
  }

  throw new BadRequestException(
    `DevEye can't change ${setting.key} in this file safely. Edit it by hand.`,
  );
}

function parseToml(text: string): TRecord {
  try {
    return parse(text);
  } catch {
    throw new BadRequestException(
      "This file isn't valid TOML. Fix it by hand first.",
    );
  }
}

function hasSetting(data: TRecord, { table, key }: TTomlSetting): boolean {
  const target = table ? data[table] : data;
  return isRecord(target) && key in target;
}

function applySetting(
  data: TRecord,
  { table, key, value }: TTomlSetting,
): void {
  const target = table ? (data[table] ??= parse('')) : data;
  if (!isRecord(target)) return;

  if (value === null) delete target[key];
  else target[key] = value;
}

function* possibleEdits(
  text: string,
  { table, key, value }: TTomlSetting,
): Generator<string> {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const setting = value === null ? [] : [stringify({ [key]: value }).trim()];
  const edit = (index: number, removed: number, added: string[]) =>
    lines.toSpliced(index, removed, ...added).join(newline);

  for (const [index, line] of lines.entries()) {
    if (line.split('=')[0].trim() === key) yield edit(index, 1, setting);
  }

  if (!table) {
    yield edit(0, 0, setting);
    return;
  }

  for (const [index, line] of lines.entries()) {
    if (line.split('#')[0].trim() === `[${table}]`) {
      yield edit(index + 1, 0, setting);
    }
  }

  const spacing = text.trim() ? [''] : [];
  yield [text.trimEnd(), ...spacing, `[${table}]`, ...setting, '']
    .slice(text.trim() ? 0 : 1)
    .join(newline);
}
