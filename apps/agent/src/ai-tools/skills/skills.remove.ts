import type { TSkill } from '@deveye/shared';
import { BadRequestException } from '@nestjs/common';
import {
  lstat,
  mkdir,
  realpath,
  rename,
  rmdir,
  unlink,
} from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import type { TSkillFolder } from './skill-folders.js';

const TRASH_FOLDER = '.trash';

function samePath(a: string, b: string): boolean {
  return process.platform === 'win32'
    ? a.toLowerCase() === b.toLowerCase()
    : a === b;
}

async function removeLink(path: string): Promise<void> {
  try {
    await unlink(path);
  } catch {
    // Windows directory symlinks and junctions refuse unlink but accept rmdir, which leaves the target alone.
    await rmdir(path);
  }
}

async function isLink(path: string): Promise<boolean> {
  const info = await lstat(path).catch(() => null);
  return info?.isSymbolicLink() ?? false;
}

async function isInsideSkillFolder(
  realPath: string,
  folders: TSkillFolder[],
): Promise<boolean> {
  const parent = dirname(realPath);
  const roots = await Promise.all(
    folders.map((folder) => realpath(folder.path).catch(() => null)),
  );

  return roots.some((root) => root !== null && samePath(root, parent));
}

export async function trashSkill(
  skill: TSkill,
  folders: TSkillFolder[],
): Promise<string | null> {
  if (skill.synced) {
    throw new BadRequestException(
      'This skill comes from claude.ai and would come back on the next sync. Remove it on claude.ai instead.',
    );
  }

  for (const location of skill.locations) {
    if (await isLink(location)) await removeLink(location);
  }

  if (!(await isInsideSkillFolder(skill.path, folders))) return null;

  const trash = join(dirname(skill.path), TRASH_FOLDER);
  const target = join(trash, `${basename(skill.path)}-${Date.now()}`);

  await mkdir(trash, { recursive: true });
  await rename(skill.path, target);

  return target;
}
