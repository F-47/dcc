import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { errorCodeOf } from './file-checks.js';
import { leadsToNetwork } from './network-links.js';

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
  const path = join(dir, 'package.json');
  if (await leadsToNetwork(path, dir)) return null;

  try {
    const content = await readFile(path, 'utf8');
    return JSON.parse(content) as TPackageJson;
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') return null;
    throw error;
  }
}
