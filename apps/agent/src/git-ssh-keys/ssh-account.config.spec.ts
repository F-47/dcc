import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  accountConfigPath,
  isAccountConfigCurrent,
  writeAccountConfig,
} from './ssh-account.config.js';
import { findSshCommand, runSsh } from './ssh-client.js';

const ALICE = { host: 'git.test:8443', username: 'alice' };

// `Host *` and an alias of the same server are what made SSH offer the wrong key.
const USER_CONFIG = `Host git.test
  HostName 127.0.0.1
  Port 2222
  IdentityFile ~/.ssh/id_bob
Host alias
  HostName 127.0.0.1
  IdentityFile ~/.ssh/id_bob
Host other.test
  Port 2200
Host *
  IdentityFile ~/.ssh/id_carol
`;

describe('SSH config of an account', { timeout: 60_000 }, () => {
  const { HOME, USERPROFILE, GIT_CONFIG_GLOBAL } = process.env;

  let home: string;
  let keyPath: string;

  const readOptions = async (host: string, args: string[] = []) => {
    const { output } = await runSsh([...args, '-G', host]);
    const lines = output.split(/\r?\n/);
    const find = (name: string) =>
      lines
        .filter((line) => line.startsWith(`${name} `))
        .map((line) => line.slice(name.length + 1));

    return {
      port: find('port'),
      hostname: find('hostname'),
      identitiesOnly: find('identitiesonly'),
      keys: find('identityfile').map((path) => path.split(/[\\/]/).at(-1)),
    };
  };

  const readOptionsOfAccount = (host: string) =>
    readOptions(host, ['-F', accountConfigPath(ALICE).replaceAll('\\', '/')]);

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'dcc ssh '));
    process.env.HOME = home;
    process.env.USERPROFILE = home;
    process.env.GIT_CONFIG_GLOBAL = join(home, 'gitconfig');
    keyPath = join(home, '.ssh', 'dcc', 'alice key');
    await mkdir(join(home, '.ssh'));
    await writeFile(process.env.GIT_CONFIG_GLOBAL, '');
    await writeFile(join(home, '.ssh', 'config'), USER_CONFIG);
    await writeAccountConfig(ALICE, keyPath);
  });

  afterEach(async () => {
    restoreEnv('HOME', HOME);
    restoreEnv('USERPROFILE', USERPROFILE);
    restoreEnv('GIT_CONFIG_GLOBAL', GIT_CONFIG_GLOBAL);
    await rm(home, { recursive: true, force: true });
  });

  it('offers only the key of the account to its host', async () => {
    expect(await readOptionsOfAccount('git.test')).toEqual({
      port: ['2222'],
      hostname: ['127.0.0.1'],
      identitiesOnly: ['yes'],
      keys: ['alice key'],
    });
  });

  it.each(['alias', 'other.test', 'unknown.test'])(
    'keeps the settings of the user for %s',
    async (host) => {
      expect(await readOptionsOfAccount(host)).toEqual(await readOptions(host));
    },
  );

  it('leaves the config of the user as it is', async () => {
    expect(await readFile(join(home, '.ssh', 'config'), 'utf8')).toBe(
      USER_CONFIG,
    );
  });

  it('notices when the key or the way to the host changed', async () => {
    expect(await isAccountConfigCurrent(ALICE, keyPath)).toBe(true);
    expect(await isAccountConfigCurrent(ALICE, `${keyPath}2`)).toBe(false);

    await writeFile(
      join(home, '.ssh', 'config'),
      USER_CONFIG.replace('2222', '2223'),
    );
    expect(await isAccountConfigCurrent(ALICE, keyPath)).toBe(false);

    await rm(accountConfigPath(ALICE));
    expect(await isAccountConfigCurrent(ALICE, keyPath)).toBe(false);
  });

  describe('SSH command', () => {
    const configure = (command: string) =>
      writeFile(
        join(home, 'gitconfig'),
        `[core]\n\tsshCommand = ${JSON.stringify(command)}\n`,
      );

    it.each([
      'ssh',
      '/usr/bin/ssh',
      'C:/Windows/System32/OpenSSH/ssh.exe',
      '"C:/Program Files/OpenSSH/ssh.exe"',
    ])('keeps using %s', async (command) => {
      await configure(command);

      expect(await findSshCommand()).toBe(command);
    });

    it.each([
      'ssh -i ~/.ssh/work',
      'plink',
      'ssh; rm -rf x',
      'tortoiseplink.exe',
    ])('does not take over %s', async (command) => {
      await configure(command);

      await expect(findSshCommand()).rejects.toThrow('its own SSH command');
    });
  });
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
