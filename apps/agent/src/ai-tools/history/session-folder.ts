import { isAbsolute, relative, resolve, sep } from 'node:path';

// Codex stores some folders in Windows' long-path form (\\?\C:\...), which resolve() keeps as a different root.
const LONG_PATH_PREFIX = /^\\\\\?\\/;

function normalizePath(path: string): string {
  const resolved = resolve(path.replace(LONG_PATH_PREFIX, ''));
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function isSameFolder(a: string, b: string): boolean {
  return normalizePath(a) === normalizePath(b);
}

export function isInsideFolder(cwd: string, folder: string): boolean {
  const path = relative(normalizePath(folder), normalizePath(cwd));

  return (
    path === '' ||
    (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path))
  );
}
