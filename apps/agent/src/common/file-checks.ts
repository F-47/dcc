import { access } from 'node:fs/promises';

export function pathExists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

export function errorCodeOf(error: unknown): unknown {
  return (error as { code?: unknown } | null)?.code;
}

export function isMissingPath(error: unknown): boolean {
  const code = errorCodeOf(error);

  return code === 'ENOENT' || code === 'ENOTDIR';
}

export function nullIfMissing(error: unknown): null {
  if (isMissingPath(error)) return null;

  throw error;
}
