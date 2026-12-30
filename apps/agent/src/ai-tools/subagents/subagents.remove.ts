import type { TSubagentFile } from '@deveye/shared';
import { mkdir, rename } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import type { TSubagentFolder } from './subagent-folders.js';

// Outside the agents folder: Claude Code also loads agents from its subfolders, so a trash folder inside would keep them active.
const TRASH_FOLDER = '.deveye-trash';

export async function trashSubagentFile(
  file: TSubagentFile,
  folder: TSubagentFolder,
): Promise<string> {
  const source =
    dirname(file.path) === folder.path ? file.path : dirname(file.path);
  const trash = join(dirname(folder.path), TRASH_FOLDER, 'agents');
  const target = join(trash, `${Date.now()}-${basename(source)}`);

  await mkdir(trash, { recursive: true });
  await rename(source, target);

  return target;
}
