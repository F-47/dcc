import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { TStartPrompt } from '../ai-tools/installed/known-ai-tools.js';
import { DEVEYE_FOLDER } from './alerts/hook-files.js';

const TASKS_FOLDER = join(DEVEYE_FOLDER, 'ai-tasks');
const KEEP_TASKS_MS = 24 * 60 * 60 * 1000;

// Issue text and test output aren't trusted. On Windows some tools start through cmd.exe, which
// would run commands hidden in them, so the text only travels in the file.
export async function writeTaskFile(
  task: string,
): Promise<Omit<TStartPrompt, 'model'>> {
  await removeOldTasks();
  const file = join(TASKS_FOLDER, `${randomUUID()}.md`);
  await writeFile(file, task, { mode: 0o600 });

  return {
    prompt: `Read the file ${file} and do the task it describes.`,
    folder: TASKS_FOLDER,
  };
}

async function removeOldTasks(): Promise<void> {
  await mkdir(TASKS_FOLDER, { recursive: true, mode: 0o700 });

  for (const name of await readdir(TASKS_FOLDER)) {
    const path = join(TASKS_FOLDER, name);
    const { mtimeMs } = await stat(path);

    if (Date.now() - mtimeMs > KEEP_TASKS_MS) await rm(path, { force: true });
  }
}
