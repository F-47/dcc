import type { TGitAccountKey } from '@dcc/shared';
import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runSsh } from './ssh-client.js';
import {
  createKeyDirectory,
  dccKeyDirectory,
  toFileName,
} from './keys/ssh-key.directory.js';

// How to reach a server, as the user set it up. Keys are left out on purpose.
const CONNECTION_OPTIONS = [
  'hostname',
  'port',
  'proxyjump',
  'proxycommand',
  'hostkeyalias',
];

// With -F, SSH reads neither of these by itself. Those that do not exist are skipped.
const USER_AND_SYSTEM_CONFIGS = [
  '~/.ssh/config',
  '/etc/ssh/ssh_config',
  '__PROGRAMDATA__/ssh/ssh_config',
];

export type TSshConnection = { hostname: string; port: string };

export function accountConfigPath(account: TGitAccountKey) {
  return join(dccKeyDirectory(), `${toFileName(account)}.config`);
}

export function knownHostsPath() {
  return join(dccKeyDirectory(), 'known_hosts');
}

// HTTPS may use a port that SSH does not.
export function toSshHost({ host }: TGitAccountKey) {
  return host.replace(/:\d+$/, '');
}

export async function findConnection(
  account: TGitAccountKey,
): Promise<TSshConnection> {
  const options = await readConnectionOptions(account);
  const find = (name: string) =>
    options.find((option) => option.name === name)?.value;

  return {
    hostname: find('hostname') ?? toSshHost(account),
    port: find('port') ?? '22',
  };
}

// Only the account's key is offered to its own host. Every other host, also one that is an alias of
// the same server, keeps exactly the settings of the user. The host as it was typed decides, because
// HostName changes the other one, and then the user's keys would be offered as well.
export async function buildAccountConfig(
  account: TGitAccountKey,
  keyPath: string,
): Promise<string> {
  const host = toSshHost(account);
  const options = await readConnectionOptions(account);

  return [
    '# Written by DCC. Changes are replaced.',
    `Match originalhost "${host}"`,
    ...options.map(({ name, value }) => `  ${name} ${value}`),
    `  IdentityFile ${quotePath(keyPath)}`,
    '  IdentitiesOnly yes',
    `  UserKnownHostsFile ${quotePath(knownHostsPath())} ~/.ssh/known_hosts`,
    `Match originalhost "*,!${host}"`,
    ...USER_AND_SYSTEM_CONFIGS.map((path) => `  Include ${path}`),
    '',
  ].join('\n');
}

export async function writeAccountConfig(
  account: TGitAccountKey,
  keyPath: string,
): Promise<void> {
  const content = await buildAccountConfig(account, keyPath);
  const path = accountConfigPath(account);
  const draft = `${path}.${randomUUID()}`;

  await createKeyDirectory();
  // Replaced in one step, because Git may be reading it.
  await writeFile(draft, content, { mode: 0o600 });
  await rename(draft, path);
}

export async function isAccountConfigCurrent(
  account: TGitAccountKey,
  keyPath: string,
): Promise<boolean> {
  try {
    const content = await readFile(accountConfigPath(account), 'utf8');

    return content === (await buildAccountConfig(account, keyPath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;

    throw error;
  }
}

async function readConnectionOptions(account: TGitAccountKey) {
  const { output } = await runSsh(['-G', toSshHost(account)]);

  return output
    .split(/\r?\n/)
    .map((line) => {
      const [name, ...words] = line.split(' ');

      return { name, value: words.join(' ') };
    })
    .filter(({ name, value }) => CONNECTION_OPTIONS.includes(name) && value);
}

// Both SSH programs on Windows read this form, also when it contains spaces.
function quotePath(path: string) {
  return `"${path.replaceAll('\\', '/')}"`;
}
