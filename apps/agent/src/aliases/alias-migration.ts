import type { TAlias, TAliasOriginal } from '@deveye/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  constants,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
} from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { z } from 'zod';
import { nullIfMissing, pathExists } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';
import { ALIASES_FOLDER } from './alias-shells.js';
import { findDefinitions, type TDefinition } from './found-aliases.js';
import { hideLines, showLines } from './profile-lines.js';

const BACKUPS_FOLDER = join(ALIASES_FOLDER, 'backups');
const SCRIPTS_FOLDER = join(ALIASES_FOLDER, 'scripts');
// A script that looks for files next to itself breaks when it moves.
const OWN_LOCATION =
  /\$PSScriptRoot|\$PSCommandPath|\$MyInvocation|%~[a-z]*0|\$\{?BASH_SOURCE|\$\{?0\b/i;

const backupSchema = z.object({
  files: z.array(z.object({ path: z.string(), copy: z.string() })),
  lines: z.array(
    z.object({ path: z.string(), line: z.string(), hidden: z.string() }),
  ),
  script: z.object({ from: z.string(), to: z.string() }).nullable(),
});

type TBackup = z.infer<typeof backupSchema>;
type TSave = (alias: TAlias) => Promise<void>;

export async function findOriginals(name: string): Promise<TAliasOriginal[]> {
  const definitions = await definitionsOf(name);
  return definitions.map(({ source, line }) => ({
    path: source,
    line: line?.text.trim() ?? null,
  }));
}

export async function findMigrated(): Promise<string[]> {
  return (await readdir(BACKUPS_FOLDER).catch(nullIfMissing)) ?? [];
}

export async function migrateAlias(alias: TAlias, save: TSave): Promise<void> {
  const { name } = alias;
  if (await pathExists(backupFolder(name))) {
    throw new ConflictException(
      `DevEye already has a backup of ${name}. Remove the new one outside DevEye yourself.`,
    );
  }

  const definitions = await definitionsOf(name);
  if (definitions.length === 0) {
    throw new NotFoundException(`DevEye didn't find ${name} outside DevEye.`);
  }
  definitions.forEach(requireOwnLine);

  const files = definitions.filter(({ line }) => !line);
  const isOwnScript =
    alias.isScript === true &&
    files.some(({ source }) => isSamePath(source, alias.command));
  if (isOwnScript && OWN_LOCATION.test((await readText(alias.command)) ?? '')) {
    throw new ConflictException(
      `${alias.command} uses its own location, so it could break if DevEye moves it.`,
    );
  }
  const script = isOwnScript
    ? {
        from: alias.command,
        to: join(SCRIPTS_FOLDER, `${name}${extname(alias.command)}`),
      }
    : null;
  if (script && (await pathExists(script.to))) {
    throw new ConflictException(`There's already a file at ${script.to}.`);
  }

  const lines = definitions.flatMap(({ source, line }) =>
    line ? [{ path: source, ...line }] : [],
  );
  const backup = await writeBackup(
    name,
    files.map(({ source }) => source),
    lines,
    script,
  );

  try {
    if (script) {
      await mkdir(SCRIPTS_FOLDER, { recursive: true });
      await copyFile(script.from, script.to, constants.COPYFILE_EXCL);
      await save({ ...alias, command: script.to });
    }
    await hideLines(lines);
    for (const { path } of backup.files) await rm(path);
  } catch (error) {
    await restoreAlias(alias, save);
    throw new ConflictException(
      `DevEye couldn't change your files, so it put everything back. ${String(error)}`,
    );
  }
}

export async function restoreAlias(alias: TAlias, save: TSave): Promise<void> {
  const folder = backupFolder(alias.name);
  const text = await readText(join(folder, 'backup.json'));
  if (text === null) {
    throw new NotFoundException(`DevEye has no backup of ${alias.name}.`);
  }
  const { files, lines, script } = backupSchema.parse(JSON.parse(text));

  const missing: { path: string; from: string }[] = [];
  for (const { path, copy } of files) {
    // The moved script may have been edited since, so it's newer than the backup.
    const from =
      script?.from === path && (await pathExists(script.to))
        ? script.to
        : join(folder, copy);
    const current = await readFile(path).catch(nullIfMissing);
    if (current === null) missing.push({ path, from });
    else if (!current.equals(await readFile(from))) {
      throw new ConflictException(
        `There's a new file at ${path}. Move it away first.`,
      );
    }
  }

  for (const { path, from } of missing) {
    await mkdir(dirname(path), { recursive: true });
    await copyFile(from, path, constants.COPYFILE_EXCL);
  }
  await showLines(lines);

  if (script) {
    if (alias.command === script.to || alias.command === script.from) {
      await save({ ...alias, command: script.from });
    }
    await rm(script.to, { force: true });
  }
  await rm(folder, { recursive: true, force: true });
}

async function writeBackup(
  name: string,
  files: string[],
  lines: { path: string; text: string; hidden: string }[],
  script: TBackup['script'],
): Promise<TBackup> {
  const folder = backupFolder(name);
  const profiles = [...new Set(lines.map(({ path }) => path))];
  const copyName = (path: string, index: number) =>
    `${index}-${basename(path)}`;

  await mkdir(folder, { recursive: true });
  try {
    await Promise.all(
      [...files, ...profiles].map((path, index) =>
        copyFile(path, join(folder, copyName(path, index))),
      ),
    );
    const backup = {
      files: files.map((path, index) => ({
        path,
        copy: copyName(path, index),
      })),
      lines: lines.map(({ path, text, hidden }) => ({
        path,
        line: text,
        hidden,
      })),
      script,
    };
    await writeText(
      join(folder, 'backup.json'),
      `${JSON.stringify(backup, null, 2)}\n`,
    );
    return backup;
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}

async function definitionsOf(name: string): Promise<TDefinition[]> {
  const definitions = await findDefinitions();
  return definitions.filter(
    (one) => one.name.toLowerCase() === name.toLowerCase(),
  );
}

function requireOwnLine({ name, source, line }: TDefinition): void {
  if (line && !line.isAlone) {
    throw new ConflictException(
      `Line ${line.index + 1} of ${source} holds more than ${name}. Take ${name} out of it yourself.`,
    );
  }
}

function backupFolder(name: string): string {
  return join(BACKUPS_FOLDER, name);
}

function isSamePath(a: string, b: string): boolean {
  const key = (path: string) =>
    process.platform === 'win32' ? join(path).toLowerCase() : join(path);
  return key(a) === key(b);
}
