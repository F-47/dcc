import { stat } from 'node:fs/promises';
import { isMissingPath } from '../common/file-checks.js';
import { isAbsolute } from 'node:path';

const WINDOWS_DRIVE_PATH = /^[a-z]:[\\/]/i;

export function isLocalAbsolutePath(path: string): boolean {
  return process.platform === 'win32'
    ? WINDOWS_DRIVE_PATH.test(path)
    : isAbsolute(path);
}

export async function withFolderState<T extends { path: string }>(
  project: T,
): Promise<T & { folderMissing: boolean }> {
  const folderMissing = await stat(project.path).then(
    (info) => !info.isDirectory(),
    isMissingPath,
  );

  return { ...project, folderMissing };
}
