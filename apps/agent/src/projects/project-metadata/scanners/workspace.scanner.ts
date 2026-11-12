import { Injectable } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { IGNORED_DIRS } from '../constants/project-metadata.constants.js';

const MAX_PACKAGE_DEPTH = 4;
const MAX_PACKAGES = 50;
const MAX_PACKAGE_SCAN_DIRS = 500;

export type TWorkspacePackageDirectory = {
  dir: string;
  relPath: string;
};

@Injectable()
export class WorkspaceScanner {
  async scan(rootDir: string): Promise<TWorkspacePackageDirectory[]> {
    const packages: TWorkspacePackageDirectory[] = [];
    const queue: Array<{ dir: string; depth: number }> = [
      { dir: rootDir, depth: 0 },
    ];

    let directoriesScanned = 0;

    while (
      queue.length > 0 &&
      directoriesScanned < MAX_PACKAGE_SCAN_DIRS &&
      packages.length < MAX_PACKAGES
    ) {
      const current = queue.shift()!;
      directoriesScanned++;

      let entries;

      try {
        entries = await readdir(current.dir, {
          withFileTypes: true,
        });
      } catch {
        continue;
      }

      if (current.dir !== rootDir) {
        const hasPackageJson = entries.some(
          (entry) => entry.isFile() && entry.name === 'package.json',
        );

        if (hasPackageJson) {
          packages.push({
            dir: current.dir,
            relPath: relative(rootDir, current.dir).split(sep).join('/'),
          });

          if (packages.length >= MAX_PACKAGES) break;
        }
      }

      if (current.depth >= MAX_PACKAGE_DEPTH) continue;

      for (const entry of entries) {
        if (!entry.isDirectory() || IGNORED_DIRS.has(entry.name)) {
          continue;
        }

        queue.push({
          dir: join(current.dir, entry.name),
          depth: current.depth + 1,
        });
      }
    }

    return packages;
  }
}
