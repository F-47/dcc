import { aliasSchema, type TFoundAlias } from '@dcc/shared';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { nullIfMissing } from '../common/file-checks.js';
import { findPathFolders } from '../common/run-tool.js';
import { findShellTargets, type TShellTarget } from './alias-shells.js';

const MAX_FILE_BYTES = 256_000;
const SCRIPT_EXTENSIONS =
  process.platform === 'win32' ? ['.ps1', '.cmd', '.bat'] : ['', '.sh'];

type TParsed = { name: string; command: string };

export async function findExistingAliases(): Promise<TFoundAlias[]> {
  const targets = await findShellTargets();
  const found = await Promise.all([
    findScripts(
      targets.some(({ id }) => id === 'pwsh') ? 'pwsh' : 'powershell',
    ),
    ...targets.map(findInProfiles),
  ]);

  const byName = new Map<string, TFoundAlias>();
  for (const alias of found.flat()) {
    const key = alias.name.toLowerCase();
    if (!byName.has(key)) byName.set(key, alias);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function findInProfiles(target: TShellTarget): Promise<TFoundAlias[]> {
  const files = await profileFiles(target);
  const parse =
    target.id === 'pwsh' || target.id === 'powershell'
      ? parsePowerShell
      : parsePosix;

  const found = await Promise.all(
    files.map(async (file) =>
      (await readSmallFile(file))
        .split(/\r?\n/)
        .flatMap((line) => parse(line, target.id === 'fish') ?? [])
        .flatMap(({ name, command }) => toFound(name, command, file)),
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
  if (name) return { name, command: body };

  const [, alias, quoted, plain] =
    /^\s*(?:Set-Alias|New-Alias|sal|nal)\s+(?:-Name\s+)?["']?([\w-]+)["']?\s+(?:-Value\s+)?(?:["']([^"']+)["']|([^\s"'-]\S*))/i.exec(
      line,
    ) ?? [];
  return alias ? { name: alias, command: quoted ?? plain } : null;
}

export function parsePosix(line: string, isFish = false): TParsed | null {
  const [, name, value] =
    /^\s*alias\s+(?:--\s+)?([\w-]+)(?:=|\s+)(.+)$/.exec(line) ?? [];
  if (!name || (!isFish && !line.includes(`${name}=`))) return null;

  const command = readWord(value, isFish);
  return command ? { name, command } : null;
}

// One shell word can join quoted and plain parts, like 'it'\''s'.
function readWord(text: string, isFish: boolean): string {
  const parts = isFish
    ? /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|\\(.)|([^\s'"\\;#]+)/y
    : /'([^']*)'|"((?:[^"\\]|\\.)*)"|\\(.)|([^\s'"\\;#]+)/y;

  let word = '';
  for (let part = parts.exec(text); part; part = parts.exec(text)) {
    const [, single, double, escaped, plain] = part;
    word +=
      (isFish ? single?.replace(/\\([\\'])/g, '$1') : single) ??
      double?.replace(/\\(["\\$`])/g, '$1') ??
      escaped ??
      plain;
  }
  return word;
}

async function findScripts(powerShell: string): Promise<TFoundAlias[]> {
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
        scripts.map((file) => readScript(join(folder, file), powerShell)),
      );
      return aliases.flat();
    }),
  );
  return found.flat();
}

async function readScript(
  file: string,
  powerShell: string,
): Promise<TFoundAlias[]> {
  const text = await readSmallFile(file);
  // Programs can sit in these folders too.
  if (!text || text.includes('\0')) return [];

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^(#|rem\b|::|@?echo off$)/i.test(line));
  const name = basename(file, extname(file));

  return toFound(name, lines.length === 1 ? lines[0] : null, file).map(
    (alias) => ({
      ...alias,
      command: alias.command ?? toRunCommand(file, powerShell),
    }),
  );
}

// The path has to mean the same in every shell, so quotes only go where all of them accept one.
export function toRunCommand(file: string, powerShell: string): string | null {
  const path = file.replaceAll('\\', '/');
  if (extname(file).toLowerCase() === '.ps1') {
    return /["$`%!]/.test(path)
      ? null
      : `${powerShell} -NoLogo -NoProfile -ExecutionPolicy Bypass -File "${path}"`;
  }
  return process.platform !== 'win32' && /^[\w./-]+$/.test(path) ? path : null;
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

// DCC adds what you type after an alias itself, so only arguments used elsewhere in a command are a problem.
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
