import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  accountConfigPath,
  isAccountConfigCurrent,
  writeAccountConfig,
} from './ssh-account.config.js';
import * as sshClient from './ssh-client.js';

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
  const runSsh = sshClient.runSsh;
  let home: string;
  let keyPath: string;
  let userConfig: string;

  const readOptions = async (host: string, config: string) => {
    const { isSuccess, output } = await runSsh([
      '-F',
      config.replaceAll('\\', '/'),
      '-G',
      host,
    ]);
    expect(isSuccess, output).toBe(true);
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

  const readOptionsOfAccount = async (host: string) => {
    await writeAccountConfig(ALICE, keyPath);
    const accountConfig = accountConfigPath(ALICE);
    const generated = await readFile(accountConfig, 'utf8');
    expect(generated.split('\n')).toContain('  Include ~/.ssh/config');
    if (process.platform === 'win32') return readOptions(host, accountConfig);

    const config = join(home, 'account.config');
    // Default config discovery and Include can resolve different homes.
    await writeFile(
      config,
      generated.replace(
        '  Include ~/.ssh/config\n',
        `  Include "${userConfig.replaceAll('\\', '/')}"\n`,
      ),
    );
    return readOptions(host, config);
  };

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'DevEye ssh '));
    const gitConfig = join(home, 'gitconfig');
    vi.stubEnv('HOME', home);
    vi.stubEnv('USERPROFILE', home);
    vi.stubEnv('GIT_CONFIG_GLOBAL', gitConfig);
    vi.stubEnv('GIT_SSH_COMMAND', undefined);
    vi.stubEnv('GIT_SSH', undefined);
    keyPath = join(home, '.ssh', 'deveye', 'alice key');
    userConfig = join(home, '.ssh', 'config');
    await mkdir(join(home, '.ssh'));
    await writeFile(gitConfig, '');
    await writeFile(userConfig, USER_CONFIG);
    vi.spyOn(sshClient, 'runSsh').mockImplementation((args) =>
      runSsh(['-F', userConfig.replaceAll('\\', '/'), ...args]),
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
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
      expect(await readOptionsOfAccount(host)).toEqual(
        await readOptions(host, userConfig),
      );
    },
  );

  it('leaves the config of the user as it is', async () => {
    await writeAccountConfig(ALICE, keyPath);
    expect(await readFile(userConfig, 'utf8')).toBe(USER_CONFIG);
  });

  it('notices when the key or the way to the host changed', async () => {
    await writeAccountConfig(ALICE, keyPath);
    expect(await isAccountConfigCurrent(ALICE, keyPath)).toBe(true);
    expect(await isAccountConfigCurrent(ALICE, `${keyPath}2`)).toBe(false);

    await writeFile(userConfig, USER_CONFIG.replace('2222', '2223'));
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

      expect(await sshClient.findSshCommand()).toBe(command);
    });

    it.each([
      'ssh -i ~/.ssh/work',
      'plink',
      'ssh; rm -rf x',
      'tortoiseplink.exe',
    ])('does not take over %s', async (command) => {
      await configure(command);

      await expect(sshClient.findSshCommand()).rejects.toThrow(
        'its own SSH command',
      );
    });
  });
});
