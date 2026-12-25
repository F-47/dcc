import { BadRequestException, NotFoundException } from '@nestjs/common';
import { realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { nullIfMissing, pathExists } from './file-checks.js';
import { leadsToNetwork } from './network-links.js';

export type TRepositoryFile = {
  absolute: string;
  relative: string;
};

export async function resolveRepositoryFile(
  root: string,
  path: string,
): Promise<TRepositoryFile> {
  const file = await resolveInsideRepository(root, path);

  if (!file) throw new NotFoundException('The file was not found.');

  const target = await stat(file.absolute);

  if (target.isDirectory()) {
    throw new NotFoundException('This is a folder, not a file.');
  }

  if (!target.isFile()) throw new NotFoundException('The file was not found.');

  return file;
}

export async function resolveRepositoryDirectory(
  root: string,
  path: string,
): Promise<TRepositoryFile> {
  const directory = await resolveInsideRepository(root, path);

  if (!directory || !(await stat(directory.absolute)).isDirectory()) {
    throw new NotFoundException('The folder was not found.');
  }

  return directory;
}

// The file may not exist yet, so this checks the closest folder that does.
export async function ensureInsideRepository(
  root: string,
  path: string,
): Promise<void> {
  if (!(await pathExists(root))) {
    throw new NotFoundException('The project folder does not exist.');
  }

  let existing = path;
  while (!(await resolveInsideRepository(root, existing))) {
    existing = dirname(existing);
  }
}

export function parseFirstChangedLine(diff: string): number | null {
  const match = /^@@ -\d+(?:,\d+)? \+(\d+)/m.exec(diff);

  return match ? Math.max(Number(match[1]), 1) : null;
}

// Links are followed before the check, so a link can't lead out of the repository.
async function resolveInsideRepository(
  root: string,
  path: string,
): Promise<TRepositoryFile | null> {
  const realRoot = await realpath(root);
  const requested = resolve(realRoot, path);

  if (await leadsToNetwork(requested, realRoot)) {
    throw new BadRequestException('The path is not inside the repository.');
  }

  const absolute = await realpath(requested).catch(nullIfMissing);

  if (!absolute) return null;

  const inside = relative(realRoot, absolute);

  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new BadRequestException('The path is not inside the repository.');
  }

  return { absolute, relative: inside.split(sep).join('/') };
}
