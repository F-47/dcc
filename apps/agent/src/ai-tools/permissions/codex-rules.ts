import type { TPermissionEffect } from '@dcc/shared';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { nullIfMissing } from '../../common/file-checks.js';

export type TCodexRule = {
  path: string;
  effect: TPermissionEffect;
  rule: string;
};

const EFFECTS: Record<string, TPermissionEffect> = {
  allow: 'allow',
  prompt: 'ask',
  forbidden: 'deny',
};

const LIST_TOKEN = /\[|\]|"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g;

function withoutComments(text: string): string {
  return text
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');
}

function callBodyEnd(text: string, openParen: number): number {
  let depth = 0;
  let quote: string | null = null;

  for (let index = openParen; index < text.length; index++) {
    const char = text[index];

    if (quote) {
      if (char === '\\') index++;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(') {
      depth++;
    } else if (char === ')' && --depth === 0) {
      return index;
    }
  }
  return text.length;
}

function patternText(body: string): string | null {
  const start = /\bpattern\s*=\s*\[/.exec(body);
  if (!start) return null;

  const words: string[] = [];
  let alternatives: string[] | null = null;
  let depth = 0;

  for (const token of body.slice(start.index).matchAll(LIST_TOKEN)) {
    const [raw, doubleQuoted, singleQuoted] = token;

    if (raw === '[') {
      depth++;
      if (depth === 2) alternatives = [];
    } else if (raw === ']') {
      if (depth === 2 && alternatives)
        words.push(`(${alternatives.join('|')})`);
      if (--depth === 0) break;
    } else {
      const word = doubleQuoted ?? singleQuoted ?? '';
      if (depth === 2) alternatives?.push(word);
      else words.push(word);
    }
  }

  return words.length > 0 ? words.join(' ') : null;
}

export function parseCodexRules(text: string): Omit<TCodexRule, 'path'>[] {
  const source = withoutComments(text);
  const rules: Omit<TCodexRule, 'path'>[] = [];

  for (const call of source.matchAll(/\bprefix_rule\s*\(/g)) {
    const openParen = call.index + call[0].length - 1;
    const body = source.slice(openParen, callBodyEnd(source, openParen));
    const rule = patternText(body);
    const decision = /\bdecision\s*=\s*["'](\w+)["']/.exec(body)?.[1];
    const effect = EFFECTS[decision ?? 'allow'];

    if (rule && effect) rules.push({ rule, effect });
  }
  return rules;
}

export async function readCodexRules(folder: string): Promise<TCodexRule[]> {
  const names = await readdir(folder).catch(nullIfMissing);
  const ruleFiles = (names ?? []).filter((name) => name.endsWith('.rules'));

  const perFile = await Promise.all(
    ruleFiles.sort().map(async (name) => {
      const path = join(folder, name);
      const text = await readFile(path, 'utf8').catch(nullIfMissing);
      return parseCodexRules(text ?? '').map((rule) => ({ ...rule, path }));
    }),
  );
  return perFile.flat();
}
