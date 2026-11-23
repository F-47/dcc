import { isAbsolute } from 'node:path';

const WINDOWS_DRIVE_PATH = /^[a-z]:[\\/]/i;

export function isLocalAbsolutePath(path: string): boolean {
  return process.platform === 'win32'
    ? WINDOWS_DRIVE_PATH.test(path)
    : isAbsolute(path);
}
