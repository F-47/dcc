import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

const IGNORED_FOLDERS = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  'coverage',
  'target',
  'vendor',
  '__pycache__',
  'venv',
]);

export type TWalkedFolder = {
  path: string;
  relativePath: string;
  entries: Dirent[];
};

type TWalkOptions = {
  maxDepth: number;
  maxFolders: number;
  skip?: (name: string) => boolean;
  // A folder that matches is returned, but its sub-folders are not.
  stopAt?: (folder: TWalkedFolder) => boolean;
};

export async function* walkFolders(
  root: string,
  { maxDepth, maxFolders, skip = isIgnoredFolder, stopAt }: TWalkOptions,
): AsyncGenerator<TWalkedFolder> {
  const queue = [{ path: root, relativePath: '', depth: 0 }];

  for (let walked = 0; queue.length > 0 && walked < maxFolders; walked++) {
    const { depth, ...location } = queue.shift()!;
    const folder = { ...location, entries: await readEntries(location.path) };

    yield folder;

    if (depth >= maxDepth || stopAt?.(folder)) continue;

    for (const { name } of folder.entries.filter((e) => e.isDirectory())) {
      if (skip(name)) continue;

      queue.push({
        path: join(folder.path, name),
        relativePath: folder.relativePath
          ? `${folder.relativePath}/${name}`
          : name,
        depth: depth + 1,
      });
    }
  }
}

// Dot folders hold tool settings, caches and even whole copies of the project, such as .claude/worktrees.
export function isIgnoredFolder(name: string) {
  return name.startsWith('.') || IGNORED_FOLDERS.has(name);
}

export function readEntries(folder: string): Promise<Dirent[]> {
  return readdir(folder, { withFileTypes: true }).catch(() => []);
}
