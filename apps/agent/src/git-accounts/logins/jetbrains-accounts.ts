import type { TGitAccountKey } from '@deveye/shared';
import { readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { nullIfMissing } from '../../common/file-checks.js';
import {
  parseJetbrainsGithubAccounts,
  parseJetbrainsGitlabAccounts,
} from './git-logins.parser.js';

const ACCOUNT_FILES = [
  { name: 'gitlab.xml', parse: parseJetbrainsGitlabAccounts },
  { name: 'github.xml', parse: parseJetbrainsGithubAccounts },
];

// These files name the accounts only. The IDE keeps their tokens elsewhere.
export async function findJetbrainsAccounts(): Promise<TGitAccountKey[]> {
  const root = join(configDirectory(), 'JetBrains');
  const folders = (await readdir(root).catch(nullIfMissing)) ?? [];

  const found = await Promise.all(
    newestVersions(folders).flatMap((folder) =>
      ACCOUNT_FILES.map(async ({ name, parse }) => {
        const path = join(root, folder, 'options', name);
        const content = await readFile(path, 'utf8').catch(nullIfMissing);

        return content === null ? [] : parse(content);
      }),
    ),
  );

  return found.flat();
}

function configDirectory() {
  const { APPDATA, XDG_CONFIG_HOME } = process.env;

  if (process.platform === 'win32' && APPDATA) return APPDATA;

  return XDG_CONFIG_HOME || join(homedir(), '.config');
}

// An update leaves the old version's folder behind, with accounts that may be removed by now.
function newestVersions(folders: string[]): string[] {
  const newest = new Map<string, string>();

  for (const folder of folders.sort()) {
    const product = /^([A-Za-z]+)\d{4}\.\d+$/.exec(folder)?.[1];

    if (product) newest.set(product, folder);
  }

  return [...newest.values()];
}
