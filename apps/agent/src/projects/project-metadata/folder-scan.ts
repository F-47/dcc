import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import {
  IGNORED_DIRS,
  LANGUAGE_BY_EXTENSION,
} from './project-metadata.constants.js';

const MAX_LANGUAGE_SCAN_DEPTH = 12;
const MAX_LANGUAGE_SCAN_FILES = 4000;
const MAX_PACKAGE_DEPTH = 4;
const MAX_PACKAGES = 50;
const MAX_PACKAGE_SCAN_DIRS = 500;

export type TWorkspacePackageDirectory = {
  dir: string;
  relPath: string;
};

export async function countLanguageFiles(
  rootDir: string,
  skipDirPaths = new Set<string>(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const queue = [{ dir: rootDir, rel: '', depth: 0 }];
  let filesCounted = 0;

  while (queue.length > 0 && filesCounted < MAX_LANGUAGE_SCAN_FILES) {
    const { dir, rel, depth } = queue.shift()!;

    for (const entry of await readEntries(dir)) {
      if (filesCounted >= MAX_LANGUAGE_SCAN_FILES) break;

      if (entry.isDirectory()) {
        const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const isSkipped =
          depth >= MAX_LANGUAGE_SCAN_DEPTH ||
          isIgnoredDir(entry.name) ||
          skipDirPaths.has(childRel);

        if (!isSkipped) {
          queue.push({
            dir: join(dir, entry.name),
            rel: childRel,
            depth: depth + 1,
          });
        }
        continue;
      }

      const language =
        entry.isFile() &&
        LANGUAGE_BY_EXTENSION[extname(entry.name).toLowerCase()];

      if (!language) continue;

      filesCounted++;
      counts.set(language, (counts.get(language) ?? 0) + 1);
    }
  }

  return counts;
}

export async function findWorkspacePackages(
  rootDir: string,
): Promise<TWorkspacePackageDirectory[]> {
  const packages: TWorkspacePackageDirectory[] = [];
  const queue = [{ dir: rootDir, depth: 0 }];
  let dirsScanned = 0;

  while (
    queue.length > 0 &&
    dirsScanned < MAX_PACKAGE_SCAN_DIRS &&
    packages.length < MAX_PACKAGES
  ) {
    const { dir, depth } = queue.shift()!;
    const entries = await readEntries(dir);
    dirsScanned++;

    const isPackage =
      dir !== rootDir &&
      entries.some((entry) => entry.isFile() && entry.name === 'package.json');

    if (isPackage) {
      packages.push({
        dir,
        relPath: relative(rootDir, dir).split(sep).join('/'),
      });
    }

    if (depth >= MAX_PACKAGE_DEPTH) continue;

    for (const entry of entries) {
      if (entry.isDirectory() && !isIgnoredDir(entry.name)) {
        queue.push({ dir: join(dir, entry.name), depth: depth + 1 });
      }
    }
  }

  return packages;
}

// Dot folders hold tool settings, caches and even whole copies of the project, such as .claude/worktrees.
function isIgnoredDir(name: string) {
  return name.startsWith('.') || IGNORED_DIRS.has(name);
}

function readEntries(dir: string): Promise<Dirent[]> {
  return readdir(dir, { withFileTypes: true }).catch(() => []);
}
