import { toSshHost, type TGitAccountKey } from '@deveye/shared';
import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { errorCodeOf } from '../common/file-checks.js';
import { runSsh } from './ssh-client.js';
import {
  createKeyDirectory,
  devEyeKeyDirectory,
  keyFileName,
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

// Reaching a site does not depend on who signs in there.
export type TSshSite = Pick<TGitAccountKey, 'host'>;

export type TSshConnection = { hostname: string; port: string };

export function accountConfigPath(account: TGitAccountKey) {
  return join(devEyeKeyDirectory(), `${keyFileName(account)}.config`);
}

export function knownHostsPath() {
  return join(devEyeKeyDirectory(), 'known_hosts');
}

export async function findConnection(site: TSshSite): Promise<TSshConnection> {
  const options = await readConnectionOptions(site);
  const find = (name: string) =>
    options.find((option) => option.name === name)?.value;

  return {
    hostname: find('hostname') ?? toSshHost(site),
    port: find('port') ?? '22',
  };
}

// Only the account's key is offered to its own host. Every other host, also one that is an alias of
// the same server, keeps exactly the settings of the user. The host as it was typed decides, because
// HostName changes the other one, and then the user's keys would be offered as well.
async function buildSshConfig(
  site: TSshSite,
  keyPath: string,
): Promise<string> {
  const host = toSshHost(site);
  const options = await readConnectionOptions(site);

  return [
    '# Written by DevEye. Changes are replaced.',
    `Match originalhost "${host}"`,
    ...options.map(({ name, value }) => `  ${name} ${value}`),
    `  IdentityFile ${toSshConfigPath(keyPath)}`,
    '  IdentitiesOnly yes',
    `  UserKnownHostsFile ${toSshConfigPath(knownHostsPath())} ~/.ssh/known_hosts`,
    `Match originalhost "*,!${host}"`,
    ...USER_AND_SYSTEM_CONFIGS.map((path) => `  Include ${path}`),
    '',
  ].join('\n');
}

export async function writeAccountConfig(
  account: TGitAccountKey,
  keyPath: string,
): Promise<void> {
  await writeSshConfig(accountConfigPath(account), account, keyPath);
}

// For trying a key before it belongs to an account.
export async function withTemporaryConfig<T>(
  site: TSshSite,
  keyPath: string,
  action: (configPath: string) => Promise<T>,
): Promise<T> {
  const path = join(devEyeKeyDirectory(), `.try-${randomUUID()}.config`);

  await writeSshConfig(path, site, keyPath);

  try {
    return await action(path);
  } finally {
    await rm(path, { force: true });
  }
}

async function writeSshConfig(
  path: string,
  site: TSshSite,
  keyPath: string,
): Promise<void> {
  const content = await buildSshConfig(site, keyPath);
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

    return content === (await buildSshConfig(account, keyPath));
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') return false;

    throw error;
  }
}

async function readConnectionOptions(site: TSshSite) {
  const { output } = await runSsh(['-G', toSshHost(site)]);

  return output
    .split(/\r?\n/)
    .map((line) => {
      const [name, ...words] = line.split(' ');

      return { name, value: words.join(' ') };
    })
    .filter(({ name, value }) => CONNECTION_OPTIONS.includes(name) && value);
}

// Both SSH programs on Windows read this form, also when it contains spaces.
function toSshConfigPath(path: string) {
  return `"${path.replaceAll('\\', '/')}"`;
}
