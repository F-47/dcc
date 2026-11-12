import { Injectable } from '@nestjs/common';
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  IGNORED_DIRS,
  LANGUAGE_BY_EXTENSION,
} from '../constants/project-metadata.constants.js';

const MAX_LANGUAGE_SCAN_DEPTH = 12;
const MAX_LANGUAGE_SCAN_FILES = 4000;

@Injectable()
export class LanguageScanner {
  async scan(
    dir: string,
    skipDirPaths?: Set<string>,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    const queue: Array<{ dir: string; rel: string; depth: number }> = [
      { dir, rel: '', depth: 0 },
    ];
    let filesExamined = 0;

    while (queue.length > 0 && filesExamined < MAX_LANGUAGE_SCAN_FILES) {
      const { dir: currentDir, rel, depth } = queue.shift()!;

      let entries: Dirent[];

      try {
        entries = await readdir(currentDir, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        if (filesExamined >= MAX_LANGUAGE_SCAN_FILES) break;

        if (entry.isDirectory()) {
          if (depth >= MAX_LANGUAGE_SCAN_DEPTH) continue;
          if (IGNORED_DIRS.has(entry.name)) continue;

          const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;

          if (skipDirPaths?.has(childRel)) continue;

          queue.push({
            dir: join(currentDir, entry.name),
            rel: childRel,
            depth: depth + 1,
          });

          continue;
        }

        if (!entry.isFile()) continue;

        const language =
          LANGUAGE_BY_EXTENSION[extname(entry.name).toLowerCase()];

        if (!language) continue;

        filesExamined++;
        counts.set(language, (counts.get(language) ?? 0) + 1);
      }
    }

    return counts;
  }
}
