import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { errorCodeOf } from './file-checks.js';

export type TPackageJson = {
  name?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
};

export async function readPackageJson(
  dir: string,
): Promise<TPackageJson | null> {
  try {
    const content = await readFile(join(dir, 'package.json'), 'utf8');
    return JSON.parse(content) as TPackageJson;
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') return null;
    throw error;
  }
}
