import { parse as parseJsonc, type ParseError } from 'jsonc-parser';
import { readFile } from 'node:fs/promises';
import { nullIfMissing } from '../../common/file-checks.js';

export type TRecord = Record<string, unknown>;

export type TConfigFile = { data: TRecord | null; unreadable: boolean };

export function isRecord(value: unknown): value is TRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function textsOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function keysOf(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

export function recordsOf(value: unknown): TRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

export function recordEntries(value: unknown): [string, TRecord][] {
  return Object.entries(isRecord(value) ? value : {}).filter(
    (entry): entry is [string, TRecord] => isRecord(entry[1]),
  );
}

export async function readConfigFile(
  path: string,
  parse: (text: string) => unknown,
): Promise<TConfigFile> {
  const text = await readFile(path, 'utf8').catch(nullIfMissing);
  if (text === null || !text.trim()) return { data: null, unreadable: false };

  try {
    const data = parse(text);
    return { data: isRecord(data) ? data : null, unreadable: false };
  } catch {
    return { data: null, unreadable: true };
  }
}

export function unreadablePaths(
  files: { path: string; file: TConfigFile }[],
): string[] {
  return files.filter(({ file }) => file.unreadable).map(({ path }) => path);
}

export function parseStrictJsonc(text: string): unknown {
  const errors: ParseError[] = [];
  const data: unknown = parseJsonc(text, errors, { allowTrailingComma: true });
  if (errors.length > 0) throw new SyntaxError('Invalid JSONC');

  return data;
}
