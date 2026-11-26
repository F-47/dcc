import { chooseSshKeySchema, gitAccountKeySchema } from '@dcc/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GitAccountsService } from '../git-accounts/git-accounts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { GitSshKeysService } from './git-ssh-keys.service.js';
import { runSshKeygen } from './ssh-keygen.js';

const run = promisify(execFile);
const isWindows = process.platform === 'win32';

type TRow = { host: string; username: string; sshKeyPath: string | null };

const ALICE = { host: 'github.com', username: 'alice' };
const BOB = { host: 'github.com', username: 'bob' };
const ALICE_ON_GITLAB = { host: 'gitlab.example.com:8443', username: 'alice.' };

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

describe('GitSshKeysService', { timeout: 60_000 }, () => {
  const { HOME, USERPROFILE } = process.env;
  const accounts = [ALICE, BOB, ALICE_ON_GITLAB];

  let home: string;
  let rows: TRow[];
  let service: GitSshKeysService;

  const find = ({ host, username }: Omit<TRow, 'sshKeyPath'>) =>
    rows.find((row) => row.host === host && row.username === username);

  const dcc = (...names: string[]) => join(home, '.ssh', 'dcc', ...names);

  const keyFiles = async () =>
    (await readdir(dcc())).filter((name) => name.includes('_ed25519'));

  const createUserKey = async (name: string, passphrase = '') => {
    await mkdir(join(home, '.ssh'), { recursive: true, mode: 0o700 });
    const path = join(home, '.ssh', name);
    const args = ['-q', '-t', 'ed25519', '-N', passphrase, '-f', path];
    await runSshKeygen(args);

    return path;
  };

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'dcc-ssh-'));
    process.env.HOME = home;
    process.env.USERPROFILE = home;
    rows = [];
    service = new GitSshKeysService(
      {
        gitAccount: {
          findUnique: ({
            where,
          }: {
            where: { host_username: Omit<TRow, 'sshKeyPath'> };
          }) => Promise.resolve(find(where.host_username) ?? null),
          findFirst: ({
            where,
          }: {
            where: { host: string; sshKeyPath: string; NOT: TRow };
          }) =>
            Promise.resolve(
              rows.find(
                (row) =>
                  row.host === where.host &&
                  row.sshKeyPath === where.sshKeyPath &&
                  row.username !== where.NOT.username,
              ) ?? null,
            ),
          upsert: ({ create }: { create: TRow }) => {
            rows = rows.filter((row) => row !== find(create));
            rows.push(create);

            return Promise.resolve(create);
          },
          updateMany: ({
            where,
            data,
          }: {
            where: TRow;
            data: Partial<TRow>;
          }) => {
            Object.assign(find(where) ?? {}, data);

            return Promise.resolve();
          },
        },
      } as unknown as PrismaService,
      {
        findOne: (key: typeof ALICE) => {
          const account = accounts.find(
            (item) => item.host === key.host && item.username === key.username,
          );

          return account
            ? Promise.resolve(account)
            : Promise.reject(new NotFoundException());
        },
      } as unknown as GitAccountsService,
    );
  });

  afterEach(async () => {
    // Assigned one by one, because a replaced process.env no longer reaches homedir().
    restoreEnv('HOME', HOME);
    restoreEnv('USERPROFILE', USERPROFILE);
    await rm(home, { recursive: true, force: true });
  });

  it('generates a separate key for each account', async () => {
    const alice = await service.generate(ALICE);
    const bob = await service.generate(BOB);
    const gitlab = await service.generate(ALICE_ON_GITLAB);

    expect(alice).toMatchObject({
      path: dcc('github.com-alice_ed25519'),
      state: 'ready',
    });
    expect(alice.publicKey).toMatch(/^ssh-ed25519 \S+ alice@github\.com$/);
    expect(
      new Set([alice.fingerprint, bob.fingerprint, gitlab.fingerprint]),
    ).toHaveLength(3);
    expect(await keyFiles()).toHaveLength(6);
    expect(await service.findForAccount(ALICE)).toEqual(alice);
  });

  it('never answers with a private key', async () => {
    const answers = [
      await service.generate(ALICE),
      await service.findForAccount(ALICE),
      await service.findFiles(),
    ];
    const secret = (await readFile(dcc('github.com-alice_ed25519'), 'utf8'))
      .split('\n')
      .slice(1, 3);

    expect(secret[0].length).toBeGreaterThan(20);
    for (const line of secret) {
      expect(JSON.stringify([answers, rows])).not.toContain(line.trim());
    }
    expect(JSON.stringify(answers)).not.toContain('PRIVATE KEY');
  });

  it('only lets the user read its directory', async () => {
    await service.generate(ALICE);

    if (isWindows) {
      const { stdout } = await run(
        join(process.env.SystemRoot ?? '', 'System32', 'icacls.exe'),
        [dcc('github.com-alice_ed25519')],
      );

      expect(stdout).not.toMatch(/Everyone|Users:|Authenticated Users/);
      expect(stdout.match(/:\(/g)?.length).toBeLessThanOrEqual(3);
    } else {
      expect((await stat(dcc())).mode & 0o077).toBe(0);
      expect((await stat(dcc('github.com-alice_ed25519'))).mode & 0o077).toBe(
        0,
      );
    }
  });

  it.each(['github.com-alice_ed25519', 'github.com-alice_ed25519.pub'])(
    'never replaces an existing %s',
    async (name) => {
      await mkdir(dcc(), { recursive: true });
      await writeFile(dcc(name), 'precious');

      await expect(service.generate(ALICE)).rejects.toThrow(ConflictException);
      expect(await readFile(dcc(name), 'utf8')).toBe('precious');
      expect(await readdir(dcc())).toEqual([name]);
      expect(rows).toEqual([]);
    },
  );

  it('creates one key when asked twice at once', async () => {
    const results = await Promise.allSettled([
      service.generate(ALICE),
      service.generate(ALICE),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(await service.findForAccount(ALICE)).toMatchObject({
      state: 'ready',
    });
    expect(await keyFiles()).toHaveLength(2);
  });

  it('does not generate while the account has a key', async () => {
    const first = await service.generate(ALICE);

    await expect(service.generate(ALICE)).rejects.toThrow('already has');
    expect(await service.findForAccount(ALICE)).toEqual(first);
  });

  it('lists and uses an existing key without changing it', async () => {
    const path = await createUserKey('id_work');
    await writeFile(join(home, '.ssh', 'config'), 'Host *\n');
    await writeFile(join(home, '.ssh', 'lonely.pub'), 'ssh-ed25519 AAAA x\n');
    await writeFile(join(home, '.ssh', 'notes.pub'), 'not a key');
    await writeFile(join(home, '.ssh', 'notes'), 'not a key');
    const before = await readFile(path, 'utf8');

    expect((await service.findFiles()).map((file) => file.path)).toEqual([
      path,
    ]);
    expect(await service.choose({ ...ALICE, path })).toMatchObject({
      path,
      state: 'ready',
    });
    expect(await readFile(path, 'utf8')).toBe(before);
    expect(await readFile(join(home, '.ssh', 'config'), 'utf8')).toBe(
      'Host *\n',
    );
  });

  it.each([
    ['outside the SSH directories', () => join(home, 'secret')],
    ['reached through a parent', () => join(home, '.ssh') + '/../secret'],
    ['that is the SSH config', () => join(home, '.ssh', 'config')],
  ])('refuses a file %s', async (_case, path) => {
    await createUserKey('id_work');
    await writeFile(join(home, 'secret'), 'x');
    await writeFile(join(home, 'secret.pub'), 'ssh-ed25519 AAAA x\n');
    await writeFile(join(home, '.ssh', 'config'), 'Host *\n');

    await expect(service.choose({ ...ALICE, path: path() })).rejects.toThrow(
      NotFoundException,
    );
    expect(rows).toEqual([]);
  });

  it('keeps one key for one account per site', async () => {
    const path = await createUserKey('id_work');
    await service.choose({ ...ALICE, path });

    await expect(service.choose({ ...BOB, path })).rejects.toThrow(
      'alice on github.com already uses this SSH key.',
    );
    await expect(
      service.choose({ ...ALICE_ON_GITLAB, path }),
    ).resolves.toMatchObject({ state: 'ready' });
  });

  it('forgets a key and keeps its files', async () => {
    const { path } = await service.generate(ALICE);

    await service.forget(ALICE);

    expect(await service.findForAccount(ALICE)).toBeNull();
    expect((await service.findFiles()).map((file) => file.path)).toEqual([
      path,
    ]);
    await expect(service.choose({ ...ALICE, path })).resolves.toMatchObject({
      state: 'ready',
    });
  });

  it('tells a key with a passphrase apart', async () => {
    const path = await createUserKey('id_locked', 'a passphrase');

    expect(await service.choose({ ...ALICE, path })).toMatchObject({
      state: 'passphrase',
      publicKey: expect.stringMatching(/^ssh-ed25519 /) as string,
    });
  });

  it('reports a missing or invalid key', async () => {
    const { path } = await service.generate(ALICE);
    const other = await createUserKey('id_other');

    await writeFile(path + '.pub', await readFile(other + '.pub'));
    expect(await service.findForAccount(ALICE)).toMatchObject({
      state: 'invalid',
    });

    await rm(path);
    expect(await service.findForAccount(ALICE)).toMatchObject({
      state: 'missing',
    });

    await writeFile(path, 'not a key\n', { mode: 0o600 });
    expect(await service.findForAccount(ALICE)).toMatchObject({
      state: 'invalid',
    });
  });

  it.skipIf(isWindows)('reports a key that others can read', async () => {
    const { path } = await service.generate(ALICE);
    await chmod(path, 0o644);

    expect(await service.findForAccount(ALICE)).toMatchObject({
      state: 'unprotected',
    });
  });

  it('refuses an account that is not known', async () => {
    await expect(
      service.generate({ host: 'github.com', username: 'eve' }),
    ).rejects.toThrow(NotFoundException);
    expect(await readdir(home)).toEqual([]);
  });

  it.each(['../x', 'a/b', 'a\\b', '-f', 'a b', '$(x)', ''])(
    'does not accept %j as a username',
    (username) => {
      expect(
        gitAccountKeySchema.safeParse({ ...ALICE, username }).success,
      ).toBe(false);
      expect(
        chooseSshKeySchema.safeParse({ ...ALICE, username, path: 'x' }).success,
      ).toBe(false);
    },
  );
});
