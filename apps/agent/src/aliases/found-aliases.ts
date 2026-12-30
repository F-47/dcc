import { aliasSchema, type TFoundAlias } from '@deveye/shared';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { nullIfMissing } from '../common/file-checks.js';
import { findPathFolders } from '../common/run-tool.js';
import { findShellTargets, type TShellTarget } from './alias-shells.js';

const MAX_FILE_BYTES = 256_000;
const SCRIPT_EXTENSIONS =
  process.platform === 'win32' ? ['.ps1', '.cmd', '.bat'] : ['', '.sh'];

type TParsed = { name: string; command: string; isAlone: boolean };

type TLine = { index: number; text: string; hidden: string; isAlone: boolean };

export type TDefinition = TFoundAlias & { line: TLine | null };

export async function findExistingAliases(): Promise<TFoundAlias[]> {
  const byName = new Map<string, TFoundAlias>();
  for (const { name, command, isScript, source } of await findDefinitions()) {
    const key = name.toLowerCase();
    if (!byName.has(key)) byName.set(key, { name, command, isScript, source });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function findDefinitions(): Promise<TDefinition[]> {
  const targets = await findShellTargets();
  const [scripts, ...profiles] = await Promise.all([
    findScripts(),
    ...targets.map(findInProfiles),
  ]);
  return [
    ...scripts.map((script) => ({ ...script, line: null })),
    ...profiles.flat(),
  ];
}

async function findInProfiles(target: TShellTarget): Promise<TDefinition[]> {
  const files = await profileFiles(target);
  const isPowerShell = target.id === 'pwsh' || target.id === 'powershell';
  const parse = isPowerShell ? parsePowerShell : parsePosix;
  // Only ":" keeps an if or a function valid in bash when this was its only line.
  const prefix = `${isPowerShell || target.id === 'fish' ? '' : ': '}# Moved to DevEye: `;

  const found = await Promise.all(
    files.map(async (file) =>
      (await readSmallFile(file))
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .flatMap((text, index, lines) => {
          const parsed = parse(text, target.id === 'fish');
          if (!parsed) return [];

          const isContinued = /[\\`]$/.test(lines[index - 1] ?? '');
          const line = {
            index,
            text,
            hidden: `${prefix}${text}`,
            isAlone: parsed.isAlone && !isContinued,
          };
          return toFound(parsed.name, parsed.command, file).map((alias) => ({
            ...alias,
            line,
          }));
        }),
    ),
  );
  return found.flat();
}

async function profileFiles({
  id,
  profile,
  script,
}: TShellTarget): Promise<string[]> {
  if (id === 'cmd') return [];
  if (id === 'fish') {
    const folder = dirname(script);
    const files = (await readdir(folder).catch(nullIfMissing)) ?? [];
    return [
      join(folder, '..', 'config.fish'),
      ...files
        .filter((file) => file.endsWith('.fish') && file !== basename(script))
        .map((file) => join(folder, file)),
    ];
  }
  if (!profile) return [];
  if (id === 'bash') {
    return ['.bashrc', '.bash_aliases', '.bash_profile', '.profile'].map(
      (file) => join(homedir(), file),
    );
  }
  if (id === 'zsh') return [profile];

  return [profile, join(dirname(profile), 'Microsoft.PowerShell_profile.ps1')];
}

export function parsePowerShell(line: string): TParsed | null {
  const [, name, body] =
    /^\s*function\s+(?:global:)?([\w-]+)\s*\{(.+)\}\s*$/i.exec(line) ?? [];
  if (name) return { name, command: body, isAlone: isOneBlock(body) };

  const [match = '', alias, quoted, plain] =
    /^\s*(?:Set-Alias|New-Alias|sal|nal)\s+(?:-Name\s+)?["']?([\w-]+)["']?\s+(?:-Value\s+)?(?:["']([^"']+)["']|([^\s"'-]\S*))/i.exec(
      line,
    ) ?? [];
  if (!alias) return null;

  const rest = line.slice(match.length);
  return {
    name: alias,
    command: quoted ?? plain,
    isAlone:
      !match.includes(';') && /^(\s+-\w+(\s+[\w,]+)?)*\s*(#.*)?$/.test(rest),
  };
}

// Two functions on one line look like one long body.
function isOneBlock(body: string): boolean {
  let depth = 0;
  for (const character of body) {
    if (character === '{') depth += 1;
    if (character === '}') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

export function parsePosix(line: string, isFish = false): TParsed | null {
  const [, name, value] =
    /^\s*alias\s+(?:--\s+)?([\w-]+)(?:=|\s+)(.+)$/.exec(line) ?? [];
  if (!name || (!isFish && !line.includes(`${name}=`))) return null;

  const { word, rest } = readWord(value, isFish);
  return word
    ? { name, command: word, isAlone: /^\s*(#.*)?$/.test(rest) }
    : null;
}

// One shell word can join quoted and plain parts, like 'it'\''s'.
function readWord(
  text: string,
  isFish: boolean,
): { word: string; rest: string } {
  const parts = isFish
    ? /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|\\(.)|([^\s'"\\;#]+)/y
    : /'([^']*)'|"((?:[^"\\]|\\.)*)"|\\(.)|([^\s'"\\;#]+)/y;

  let word = '';
  let end = 0;
  for (let part = parts.exec(text); part; part = parts.exec(text)) {
    const [, single, double, escaped, plain] = part;
    word +=
      (isFish ? single?.replace(/\\([\\'])/g, '$1') : single) ??
      double?.replace(/\\(["\\$`])/g, '$1') ??
      escaped ??
      plain;
    end = parts.lastIndex;
  }
  return { word, rest: text.slice(end) };
}

async function findScripts(): Promise<TFoundAlias[]> {
  const onPath = new Set(
    findPathFolders().map((folder) => resolve(folder).toLowerCase()),
  );
  const folders = ['bin', join('.local', 'bin')]
    .map((folder) => join(homedir(), folder))
    .filter((folder) => onPath.has(folder.toLowerCase()));

  const found = await Promise.all(
    folders.map(async (folder) => {
      const files = (await readdir(folder).catch(nullIfMissing)) ?? [];
      const scripts = SCRIPT_EXTENSIONS.flatMap((extension) =>
        files.filter((file) => extname(file).toLowerCase() === extension),
      );
      const aliases = await Promise.all(
        scripts.map((file) => readScript(join(folder, file))),
      );
      return aliases.flat();
    }),
  );
  return found.flat();
}

async function readScript(file: string): Promise<TFoundAlias[]> {
  const text = await readSmallFile(file);
  // Programs can sit in these folders too.
  if (!text || text.includes('\0')) return [];
  if (process.platform !== 'win32' && !((await stat(file)).mode & 0o111)) {
    return [];
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^(#|rem\b|::|@?echo off$)/i.test(line));
  const name = basename(file, extname(file));

  return toFound(name, lines.length === 1 ? lines[0] : null, file).map(
    (alias) =>
      alias.command ? alias : { ...alias, command: file, isScript: true },
  );
}

function toFound(
  name: string,
  text: string | null,
  source: string,
): TFoundAlias[] {
  if (!aliasSchema.shape.name.safeParse(name).success) return [];

  const command = text && toPlainCommand(text);
  const isUsable = aliasSchema.shape.command.safeParse(command).success;
  return [{ name, command: isUsable ? command : null, source }];
}

// DevEye adds what you type after an alias itself, so only arguments used elsewhere in a command are a problem.
function toPlainCommand(text: string): string | null {
  const command = text
    .trim()
    .replace(/^(@|&\s+|exec\s+)/, '')
    .replace(/\s*;?\s*(@args|\$args|\$argv|%\*|"\$@"|\$@)\s*;?$/i, '')
    .trim();

  return /@args|\$args|\$argv|%[*~\d]|\$[@*\d]/i.test(command) ? null : command;
}

async function readSmallFile(file: string): Promise<string> {
  try {
    const info = await stat(file);
    return info.isFile() && info.size <= MAX_FILE_BYTES
      ? await readFile(file, 'utf8')
      : '';
  } catch {
    return '';
  }
}
