import { BadRequestException, NotFoundException } from '@nestjs/common';
import { realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

export type TRepositoryFile = {
  absolute: string;
  relative: string;
};

// Links are followed before the check, so a link can't lead out of the repository.
export async function resolveRepositoryFile(
  root: string,
  path: string,
): Promise<TRepositoryFile> {
  const realRoot = await realpath(root);
  const absolute = await realpath(resolve(realRoot, path)).catch(
    rethrowUnlessMissing,
  );

  if (!absolute) throw fileNotFound();

  const inside = relative(realRoot, absolute);

  if (
    inside === '' ||
    inside === '..' ||
    inside.startsWith(`..${sep}`) ||
    isAbsolute(inside)
  ) {
    throw new BadRequestException('The file is not inside the repository.');
  }

  if (!(await stat(absolute)).isFile()) throw fileNotFound();

  return { absolute, relative: inside.split(sep).join('/') };
}

export function parseFirstChangedLine(diff: string): number | null {
  const match = /^@@ -\d+(?:,\d+)? \+(\d+)/m.exec(diff);

  return match ? Math.max(Number(match[1]), 1) : null;
}

function fileNotFound() {
  return new NotFoundException('The file was not found.');
}

function rethrowUnlessMissing(error: unknown): null {
  const { code } = error as NodeJS.ErrnoException;

  if (code === 'ENOENT' || code === 'ENOTDIR') return null;

  throw error;
}
