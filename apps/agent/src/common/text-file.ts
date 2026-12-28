import { randomUUID } from 'node:crypto';
import {
  mkdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname } from 'node:path';
import { nullIfMissing } from './file-checks.js';

// Only a missing file is null. Callers save over what they read, so any other failure has to stop them.
export function readText(file: string): Promise<string | null> {
  return readFile(file, 'utf8').catch(nullIfMissing);
}

// Windows fails two renames onto one file at once, so writes to a file wait for the one before.
const pendingWrites = new Map<string, Promise<void>>();

// Follows a linked file instead of replacing the link, and keeps the permissions of a file that exists.
export function writeText(
  file: string,
  text: string,
  newFileMode?: number,
): Promise<void> {
  const write = (pendingWrites.get(file) ?? Promise.resolve())
    .catch(() => {})
    .then(() => replaceFile(file, text, newFileMode));
  pendingWrites.set(file, write);
  return write;
}

// Codex asks to re-trust a changed hook, and other tools read these files: skip unchanged ones, swap the rest in whole.
async function replaceFile(
  file: string,
  text: string,
  newFileMode?: number,
): Promise<void> {
  const target = (await realpath(file).catch(nullIfMissing)) ?? file;
  if ((await readText(target)) === text) return;

  await mkdir(dirname(target), { recursive: true, mode: 0o700 });
  const mode = (await stat(target).catch(nullIfMissing))?.mode ?? newFileMode;
  // A project could hold a link under a name it can guess, which would send the text to another file.
  const temporary = `${target}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, text, { mode, flag: 'wx' });
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
