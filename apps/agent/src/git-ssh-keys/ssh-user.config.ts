import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';
import { errorCodeOf } from '../common/file-checks.js';
import { sshDirectory } from './keys/ssh-key.directory.js';

export type TUserSshHost = { alias: string; keyPaths: string[] };

// Patterns such as "*" or "!work" name no host that could be contacted.
const HOST_NAME = /^[A-Za-z0-9][\w.-]*$/;

// Only the hosts and keys the user names in the main file. SSH itself resolves every other setting.
export async function readUserSshConfig(): Promise<TUserSshHost[]> {
  try {
    return parseUserSshConfig(
      await readFile(join(sshDirectory(), 'config'), 'utf8'),
    );
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') return [];

    throw error;
  }
}

export function parseUserSshConfig(content: string): TUserSshHost[] {
  const hosts: TUserSshHost[] = [];
  let current: TUserSshHost[] = [];

  for (const line of content.split(/\r?\n/)) {
    const [, keyword, value] = /^\s*(\w+)(?:\s*=\s*|\s+)(.+?)\s*$/.exec(
      line,
    ) ?? [null, '', ''];

    switch (keyword.toLowerCase()) {
      case 'host':
        current = value
          .split(/\s+/)
          .map((name) => name.replaceAll('"', ''))
          .filter((name) => HOST_NAME.test(name))
          .map((alias) => ({ alias, keyPaths: [] }));
        hosts.push(...current);
        break;
      case 'match':
        current = [];
        break;
      case 'identityfile': {
        const path = toKeyPath(value);
        if (path) for (const { keyPaths } of current) keyPaths.push(path);
        break;
      }
    }
  }

  return hosts;
}

// Paths with tokens that depend on the connection are left to SSH.
function toKeyPath(value: string): string | null {
  const path = value
    .replaceAll('"', '')
    .replace(/^(?:~|%d|\$\{HOME\})(?=[\\/])/, () => homedir());

  return isAbsolute(path) && !/[%$]/.test(path) ? normalize(path) : null;
}
