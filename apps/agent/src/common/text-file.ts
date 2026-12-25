import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export function readText(file: string): Promise<string | null> {
  return readFile(file, 'utf8').catch(() => null);
}

// Windows fails two renames onto one file at once, so writes to a file wait for the one before.
const pendingWrites = new Map<string, Promise<void>>();

export function writeText(
  file: string,
  text: string,
  mode?: number,
): Promise<void> {
  const write = (pendingWrites.get(file) ?? Promise.resolve())
    .catch(() => {})
    .then(() => replaceFile(file, text, mode));
  pendingWrites.set(file, write);
  return write;
}

// Codex asks to re-trust a changed hook, and other tools read these files: skip unchanged ones, swap the rest in whole.
async function replaceFile(
  file: string,
  text: string,
  mode?: number,
): Promise<void> {
  if ((await readText(file)) === text) return;

  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.tmp`;
  try {
    await writeFile(temporary, text, { mode });
    await rename(temporary, file);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
