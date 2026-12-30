import type {
  TGitAccount,
  TGitAccountSource,
  TSshKeyCheck,
} from '@deveye/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { execFile, spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { delimiter, join } from 'node:path';
import { promisify } from 'node:util';
import type { GitAccountsService } from '../src/git-accounts/git-accounts.service.js';
import type { GitSshKeysService } from '../src/git-ssh-keys/git-ssh-keys.service.js';
import { GitConfigReleaseService } from '../src/git/git-config-release.service.js';
import { GitConfigService } from '../src/git/git-config.service.js';
import { GitCommands } from '../src/git/git.commands.js';
import { GitService } from '../src/git/git.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { GitRemotesService } from '../src/project-git-account/git-remotes.service.js';
import { ProjectGitAccountService } from '../src/project-git-account/project-git-account.service.js';
import type { ProjectsService } from '../src/projects/projects.service.js';

const run = promisify(execFile);

// CI points TMPDIR at /dev/shm, which is mounted noexec, and the fake gh and glab must run.
const SCRATCH_ROOT = join(process.cwd(), 'node_modules', '.cache');
const PROJECT_A = 1;
const PROJECT_B = 2;

// Stand-ins for the real CLIs. Tokens are files named <user>, so a missing file is a signed-out user.
const FAKE_GH = `#!/bin/sh
test "$1 $2 $3 $5" = "auth token --hostname --user" || exit 2
cat "$FAKE_TOKENS/$6" 2>/dev/null
`;
const FAKE_GLAB = `#!/bin/sh
case "$1 $2" in
  "config get") cat "$FAKE_TOKENS/glab-user" ;;
  "auth git-credential") user=$(cat "$FAKE_TOKENS/glab-user"); printf 'username=%s\\npassword=%s\\n' "$user" "$(cat "$FAKE_TOKENS/$user")" ;;
  *) exit 2 ;;
esac
`;

describe('ProjectGitAccountService (integration)', { timeout: 60_000 }, () => {
  const originalEnv = { ...process.env };
  const selections = new Map<
    number,
    { host: string; username: string } | null
  >();
  const accounts = new Map<string, TGitAccount>();
  const sshKeys = {
    findCommand: vi.fn<GitSshKeysService['findCommand']>(),
    prepare: vi.fn<GitSshKeysService['prepare']>(),
    isPrepared: vi.fn<GitSshKeysService['isPrepared']>(),
    check: vi.fn<GitSshKeysService['check']>(),
    checkKnown: vi.fn<GitSshKeysService['checkKnown']>(),
  };

  let directory: string;
  let template: string;
  let server: Server;
  let host: string;
  let authenticatedUsers: string[];
  let isPublic: boolean;
  let service: ProjectGitAccountService;
  const gitCommands = new GitCommands();

  const pathOf = (projectId: number) => join(directory, `project-${projectId}`);

  const git = async (projectId: number, ...args: string[]) =>
    (await run('git', args, { cwd: pathOf(projectId) })).stdout.trim();

  const addAccount = (
    username: string,
    overrides: Partial<TGitAccount> = {},
    source: TGitAccountSource = 'GitHub CLI',
  ) => {
    const account: TGitAccount = {
      host,
      username,
      name: `${username} name`,
      email: `${username}@example.com`,
      sources: [source],
      hasSshKey: false,
      ...overrides,
    };

    accounts.set(`${account.host}/${username}`, account);

    return account;
  };

  const select = (
    projectId: number,
    username: string,
    replaceExisting = false,
  ) => service.select(projectId, { host, username, replaceExisting });

  const setToken = (file: string, token: string) =>
    writeFile(join(directory, 'tokens', file), token);

  const commit = (projectId: number) =>
    git(projectId, 'commit', '--quiet', '--allow-empty', '-m', 'change');
  const push = (projectId: number) =>
    git(projectId, 'push', '--quiet', 'origin', 'HEAD:main');

  const commitAndPush = async (projectId: number) => {
    authenticatedUsers = [];
    await commit(projectId);
    await push(projectId);
    await git(projectId, 'fetch', '--quiet', 'origin');

    return {
      author: await git(projectId, 'log', '-1', '--format=%an <%ae>'),
      authenticatedAs: [...new Set(authenticatedUsers)],
    };
  };

  beforeAll(async () => {
    // Accepts only `<user>:token-<user>` and records who authenticated.
    server = createServer((request, response) => {
      const [user, password] = Buffer.from(
        request.headers.authorization?.split(' ')[1] ?? '',
        'base64',
      )
        .toString()
        .split(':');

      const isRead = request.url?.includes('git-upload-pack') ?? false;
      const isAnonymousRead = isPublic && isRead && !user;

      if (!isAnonymousRead && (!user || password !== `token-${user}`)) {
        response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="test"' });
        response.end();
        return;
      }

      if (user) authenticatedUsers.push(user);

      const url = new URL(request.url ?? '/', 'http://server');
      const backend = spawn('git', ['http-backend'], {
        env: {
          ...process.env,
          GIT_PROJECT_ROOT: join(directory, 'server'),
          GIT_HTTP_EXPORT_ALL: '1',
          REMOTE_USER: user,
          PATH_INFO: url.pathname,
          QUERY_STRING: url.search.slice(1),
          REQUEST_METHOD: request.method,
          CONTENT_TYPE: request.headers['content-type'] ?? '',
          GIT_PROTOCOL: String(request.headers['git-protocol'] ?? ''),
        },
      });
      const chunks: Buffer[] = [];

      request.pipe(backend.stdin);
      backend.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
      backend.on('close', () => {
        const output = Buffer.concat(chunks);
        const headerEnd = output.indexOf('\r\n\r\n');
        let status = 200;

        for (const line of output
          .subarray(0, headerEnd)
          .toString()
          .split('\r\n')) {
          const [name, value] = line.split(': ');

          if (name === 'Status') status = Number(value.slice(0, 3));
          else response.setHeader(name, value);
        }

        response.writeHead(status);
        response.end(output.subarray(headerEnd + 4));
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    await mkdir(SCRATCH_ROOT, { recursive: true });
    const seed = await mkdtemp(
      join(SCRATCH_ROOT, 'deveye-git-account-template-'),
    );
    template = seed;
    await Promise.all(
      ['bin', 'tokens', 'server'].map((name) => mkdir(join(seed, name))),
    );

    for (const [name, content] of [
      ['gh', FAKE_GH],
      ['glab', FAKE_GLAB],
    ]) {
      await writeFile(join(seed, 'bin', name), content, { mode: 0o755 });
    }

    // A machine-wide helper that would authenticate every repository as the wrong user.
    await writeFile(
      join(seed, 'gitconfig'),
      [
        '[user]',
        '\tname = Global Name',
        '\temail = global@example.com',
        '[credential]',
        '\thelper = "!f() { echo username=global; echo password=token-global; }; f"',
        '',
      ].join('\n'),
    );

    const env = {
      ...originalEnv,
      GIT_CONFIG_GLOBAL: join(seed, 'gitconfig'),
      GIT_CONFIG_NOSYSTEM: '1',
    };
    await Promise.all([
      ...['alice', 'bob'].map((user) =>
        writeFile(join(seed, 'tokens', user), `token-${user}`),
      ),
      ...[PROJECT_A, PROJECT_B].map(async (projectId) => {
        const bare = join(seed, 'server', `repo-${projectId}`);
        const cwd = join(seed, `project-${projectId}`);
        await run('git', ['init', '--quiet', '--bare', '--template=', bare], {
          env,
        });
        await run('git', ['-C', bare, 'config', 'http.receivepack', 'true'], {
          env,
        });
        await run('git', ['init', '--quiet', '--template=', cwd], { env });
        await run(
          'git',
          ['remote', 'add', 'origin', `http://${host}/repo-${projectId}`],
          { cwd, env },
        );
      }),
    ]);
  });

  afterAll(async () => {
    try {
      if (server?.listening) {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
    } finally {
      if (template) await rm(template, { recursive: true, force: true });
    }
  });

  beforeEach(async () => {
    directory = await mkdtemp(join(SCRATCH_ROOT, 'deveye-git-account-'));
    await cp(template, directory, { recursive: true });
    selections.clear();
    accounts.clear();
    vi.resetAllMocks();
    authenticatedUsers = [];
    isPublic = false;

    for (const [name, value] of Object.entries({
      PATH: `${join(directory, 'bin')}${delimiter}${originalEnv.PATH ?? ''}`,
      FAKE_TOKENS: join(directory, 'tokens').replaceAll('\\', '/'),
      GIT_CONFIG_GLOBAL: join(directory, 'gitconfig'),
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_TERMINAL_PROMPT: '0',
      GIT_ASKPASS: '',
      SSH_ASKPASS: '',
    })) {
      vi.stubEnv(name, value);
    }

    const gitService = new GitService(
      {
        findOne: (id: number) => Promise.resolve({ id, path: pathOf(id) }),
      } as unknown as ProjectsService,
      gitCommands,
    );
    const prisma = {
      project: {
        findUniqueOrThrow: ({ where }: { where: { id: number } }) =>
          Promise.resolve({
            gitAccount: selections.get(where.id) ?? null,
            gitAccountId: selections.get(where.id) ? where.id : null,
          }),
        findMany: ({ where }: { where: { id: { not: number } } }) =>
          Promise.resolve(
            [...selections]
              .filter(([id, selection]) => id !== where.id.not && selection)
              .map(([id]) => ({ path: pathOf(id) })),
          ),
        update: vi.fn(
          ({
            where,
            data,
          }: {
            where: { id: number };
            data: {
              gitAccount: {
                connect?: { host_username: { host: string; username: string } };
              };
            };
          }) => {
            selections.set(
              where.id,
              data.gitAccount.connect?.host_username ?? null,
            );
            return Promise.resolve();
          },
        ),
      },
      $transaction: (work: (tx: unknown) => Promise<unknown>) => work(prisma),
    } as unknown as PrismaService;
    const accountsService = {
      findOne: (key: { host: string; username: string }) => {
        const account = accounts.get(`${key.host}/${key.username}`);

        return account
          ? Promise.resolve(account)
          : Promise.reject(new NotFoundException());
      },
    } as unknown as GitAccountsService;

    sshKeys.findCommand.mockResolvedValue(null);
    const gitConfig = new GitConfigService(gitCommands);

    service = new ProjectGitAccountService(
      prisma,
      gitService,
      accountsService,
      gitConfig,
      new GitConfigReleaseService(prisma, gitConfig),
      new GitRemotesService(gitCommands),
      gitCommands,
      sshKeys as unknown as GitSshKeysService,
    );
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  });

  it('commits and authenticates two repositories as two GitHub accounts', async () => {
    addAccount('alice');
    addAccount('bob');

    await select(PROJECT_A, 'alice');
    await select(PROJECT_B, 'bob');

    await expect(commitAndPush(PROJECT_A)).resolves.toEqual({
      author: 'alice name <alice@example.com>',
      authenticatedAs: ['alice'],
    });
    await expect(commitAndPush(PROJECT_B)).resolves.toEqual({
      author: 'bob name <bob@example.com>',
      authenticatedAs: ['bob'],
    });
  });

  it('switches one repository without affecting another, its history, its remote or global config', async () => {
    addAccount('alice');
    addAccount('bob');
    const globalConfig = await readFile(join(directory, 'gitconfig'), 'utf8');

    await select(PROJECT_A, 'alice');
    await select(PROJECT_B, 'alice');
    await commitAndPush(PROJECT_A);
    await commitAndPush(PROJECT_B);

    await select(PROJECT_A, 'bob');

    expect((await commitAndPush(PROJECT_A)).authenticatedAs).toEqual(['bob']);
    expect((await commitAndPush(PROJECT_B)).authenticatedAs).toEqual(['alice']);
    expect(await git(PROJECT_A, 'log', '--format=%an')).toBe(
      'bob name\nalice name',
    );
    expect(await git(PROJECT_A, 'remote', 'get-url', 'origin')).toBe(
      `http://${host}/repo-1`,
    );
    expect(await readFile(join(directory, 'gitconfig'), 'utf8')).toBe(
      globalConfig,
    );
  });

  it('authenticates with the GitLab CLI only while it holds the selected account', async () => {
    addAccount('alice', {}, 'GitLab CLI');
    await setToken('glab-user', 'alice');
    await select(PROJECT_A, 'alice');

    expect((await commitAndPush(PROJECT_A)).authenticatedAs).toEqual(['alice']);

    await setToken('glab-user', 'bob');

    authenticatedUsers = [];
    await commit(PROJECT_A);
    await expect(push(PROJECT_A)).rejects.toThrow();
    expect(authenticatedUsers).toEqual([]);
  });

  it('never writes a token to the repository config', async () => {
    addAccount('alice');

    await select(PROJECT_A, 'alice');

    expect(
      await readFile(join(pathOf(PROJECT_A), '.git', 'config'), 'utf8'),
    ).not.toContain('token-alice');
  });

  it('uses Git Credential Manager with a username for a login it keeps', async () => {
    addAccount('alice', {}, 'Windows Credential Manager');

    await select(PROJECT_A, 'alice');

    expect(
      await git(
        PROJECT_A,
        'config',
        '--local',
        '--get',
        `credential.http://${host}.username`,
      ),
    ).toBe('alice');
    expect(
      await git(
        PROJECT_A,
        'config',
        '--local',
        '--get-all',
        `credential.http://${host}.helper`,
      ),
    ).toBe('manager');
  });

  it('reports the selected account and how the remote authenticates', async () => {
    addAccount('alice');

    await expect(service.find(PROJECT_A)).resolves.toMatchObject({
      account: null,
      state: 'none',
      name: 'Global Name',
      isLocal: false,
      hasCustomConfig: false,
    });

    await expect(select(PROJECT_A, 'alice')).resolves.toMatchObject({
      account: { host, username: 'alice' },
      state: 'active',
      email: 'alice@example.com',
      isLocal: true,
      hasCustomConfig: false,
      remotes: [{ name: 'origin', host, auth: 'account' }],
    });
  });

  it('reports a repository whose config was changed outside DevEye', async () => {
    addAccount('alice');
    await select(PROJECT_A, 'alice');

    await git(PROJECT_A, 'config', 'user.email', 'other@example.com');

    await expect(service.find(PROJECT_A)).resolves.toMatchObject({
      state: 'changed',
    });
  });

  describe('missing or expired credentials', () => {
    it('reports an account that is signed out and refuses to select it', async () => {
      addAccount('alice');
      await select(PROJECT_A, 'alice');
      addAccount('alice', { sources: [] });

      await expect(service.find(PROJECT_A)).resolves.toMatchObject({
        state: 'signed-out',
      });
      await expect(select(PROJECT_B, 'alice')).rejects.toThrow(
        ConflictException,
      );
    });

    it('does not fall back to another account when the login is gone', async () => {
      addAccount('alice');
      await select(PROJECT_A, 'alice');
      await rm(join(directory, 'tokens', 'alice'));

      await commit(PROJECT_A);
      await expect(push(PROJECT_A)).rejects.toThrow();
      expect(authenticatedUsers).toEqual([]);
    });

    it('reports a rejected token without revealing it', async () => {
      addAccount('alice');
      await setToken('alice', 'expired-secret');
      await select(PROJECT_A, 'alice');

      const check = await service.check(PROJECT_A);

      expect(check).toMatchObject({ isConnected: false, remote: 'origin' });
      expect(check.message).not.toContain('expired-secret');
    });

    it('does not call a public repository connected when the login is gone', async () => {
      addAccount('alice');
      await select(PROJECT_A, 'alice');
      await commitAndPush(PROJECT_A);
      isPublic = true;
      await rm(join(directory, 'tokens', 'alice'));

      await git(PROJECT_A, 'ls-remote', 'origin');
      await expect(service.check(PROJECT_A)).resolves.toMatchObject({
        isConnected: false,
      });
    });

    it('confirms a working login', async () => {
      addAccount('alice');
      await select(PROJECT_A, 'alice');
      await commitAndPush(PROJECT_A);

      await expect(service.check(PROJECT_A)).resolves.toEqual({
        isConnected: true,
        remote: 'origin',
        message: null,
      });
    });
  });

  it('asks for a commit email instead of using the global one', async () => {
    addAccount('alice', { email: null });

    await expect(select(PROJECT_A, 'alice')).rejects.toThrow(
      /commit name and email/,
    );
    await expect(
      git(PROJECT_A, 'config', '--local', '--get', 'user.email'),
    ).rejects.toThrow();
  });

  describe('remotes', () => {
    it('refuses an account of another host', async () => {
      addAccount('alice', { host: 'gitlab.example.com' });

      await expect(
        service.select(PROJECT_A, {
          host: 'gitlab.example.com',
          username: 'alice',
          replaceExisting: false,
        }),
      ).rejects.toThrow(/no remote on gitlab.example.com/);
    });

    it('configures only the matching host of a repository with remotes on several hosts', async () => {
      addAccount('alice');
      await git(
        PROJECT_A,
        'remote',
        'add',
        'mirror',
        'https://gitlab.example.com/team/repo.git',
      );

      const { remotes } = await select(PROJECT_A, 'alice');

      expect(remotes.map(({ name, auth }) => [name, auth])).toEqual([
        ['origin', 'account'],
        ['mirror', 'default'],
      ]);
      expect(await git(PROJECT_A, 'config', '--local', '--list')).not.toContain(
        'credential.https://gitlab.example.com',
      );
    });

    it('sets only the commit identity for an SSH remote and says it uses an SSH key', async () => {
      addAccount('alice', { host: 'git.example.com' });
      await git(
        PROJECT_A,
        'remote',
        'set-url',
        'origin',
        'git@git.example.com:team/repo.git',
      );

      const result = await service.select(PROJECT_A, {
        host: 'git.example.com',
        username: 'alice',
        replaceExisting: false,
      });

      expect(result).toMatchObject({
        email: 'alice@example.com',
        remotes: [{ auth: 'ssh-key' }],
      });
      await expect(
        git(PROJECT_A, 'config', '--local', '--get', 'core.sshCommand'),
      ).rejects.toThrow();
    });

    describe('with an SSH key', () => {
      const COMMAND = "ssh -F '/keys/alice.config'";
      const key = { host: 'git.example.com', username: 'alice' };
      const selectAlice = (replaceExisting = false) =>
        service.select(PROJECT_A, { ...key, replaceExisting });
      const readCommand = () =>
        git(PROJECT_A, 'config', '--local', '--get', 'core.sshCommand');
      const setRemote = (url: string) =>
        git(PROJECT_A, 'remote', 'set-url', 'origin', url);

      beforeEach(async () => {
        addAccount('alice', { ...key, hasSshKey: true });
        await setRemote('git@git.example.com:team/repo.git');
        sshKeys.findCommand.mockResolvedValue(COMMAND);
        sshKeys.prepare.mockResolvedValue();
        sshKeys.isPrepared.mockResolvedValue(true);
      });

      it('signs in with the key of the account', async () => {
        expect(await selectAlice()).toMatchObject({
          state: 'active',
          remotes: [{ auth: 'account' }],
        });
        expect(sshKeys.prepare).toHaveBeenCalled();
        expect(await readCommand()).toBe(COMMAND);
      });

      it('puts back what the project had', async () => {
        await selectAlice();
        await service.reset(PROJECT_A);

        await expect(readCommand()).rejects.toThrow();
      });

      it("asks before it replaces the project's own SSH command", async () => {
        await git(PROJECT_A, 'config', 'core.sshCommand', 'ssh -i mine');

        await expect(selectAlice()).rejects.toThrow(ConflictException);
        expect(await readCommand()).toBe('ssh -i mine');

        await selectAlice(true);
        expect(await readCommand()).toBe(COMMAND);
        expect(await service.reset(PROJECT_A)).toMatchObject({
          hasCustomConfig: true,
        });
        expect(await readCommand()).toBe('ssh -i mine');
      });

      it('changes nothing when the key cannot be used', async () => {
        sshKeys.prepare.mockRejectedValue(new ConflictException());

        await expect(selectAlice()).rejects.toThrow(ConflictException);
        await expect(readCommand()).rejects.toThrow();
      });

      it('notices when the key file is gone', async () => {
        await selectAlice();
        sshKeys.isPrepared.mockResolvedValue(false);

        expect(await service.find(PROJECT_A)).toMatchObject({
          state: 'changed',
        });
      });

      it('follows when another key was chosen', async () => {
        await selectAlice();
        sshKeys.findCommand.mockResolvedValue('ssh -F other');

        expect(await service.find(PROJECT_A)).toMatchObject({
          state: 'active',
        });
        expect(await readCommand()).toBe('ssh -F other');
      });

      it('follows when the account let go of its key', async () => {
        await selectAlice();
        sshKeys.findCommand.mockResolvedValue(null);

        expect(await service.find(PROJECT_A)).toMatchObject({
          state: 'active',
        });
        await expect(readCommand()).rejects.toThrow();
      });

      it('leaves a new commit identity for the user to accept', async () => {
        await selectAlice();
        await git(PROJECT_A, 'config', 'user.email', 'other@example.com');
        sshKeys.findCommand.mockResolvedValue('ssh -F other');

        expect(await service.find(PROJECT_A)).toMatchObject({
          state: 'changed',
        });
        expect(await readCommand()).toBe(COMMAND);
      });

      describe('switching the remote', () => {
        const HTTPS_URL = 'https://git.example.com/team/repo.git';
        const readUrl = () => git(PROJECT_A, 'remote', 'get-url', 'origin');
        const signIn = (state: TSshKeyCheck['state']) =>
          sshKeys.checkKnown.mockResolvedValue({
            state,
            username: 'alice',
            hostFingerprint: null,
            canForgetHost: false,
          });
        const switchTo = (protocol: 'https' | 'ssh') =>
          service.switchRemoteProtocol(PROJECT_A, {
            remote: 'origin',
            protocol,
          });

        it('goes back to HTTPS and drops the key', async () => {
          await selectAlice();

          expect(await switchTo('https')).toMatchObject({
            state: 'active',
            remotes: [{ protocol: 'https', auth: 'account' }],
          });
          expect(await readUrl()).toBe(HTTPS_URL);
          await expect(readCommand()).rejects.toThrow();
        });

        it('uses the key once it signs in', async () => {
          await setRemote(HTTPS_URL);
          await selectAlice();
          signIn('connected');

          expect(await switchTo('ssh')).toMatchObject({
            state: 'active',
            remotes: [{ protocol: 'ssh', auth: 'account' }],
          });
          expect(await readUrl()).toBe('git@git.example.com:team/repo.git');
          expect(await readCommand()).toBe(COMMAND);
        });

        it('keeps HTTPS when the key does not sign in', async () => {
          await setRemote(HTTPS_URL);
          await selectAlice();
          signIn('rejected');

          await expect(switchTo('ssh')).rejects.toThrow(ConflictException);
          expect(await readUrl()).toBe(HTTPS_URL);
        });

        it('keeps HTTPS while a new commit identity waits to be accepted', async () => {
          await setRemote(HTTPS_URL);
          await selectAlice();
          await git(PROJECT_A, 'config', 'user.email', 'other@example.com');
          signIn('connected');

          await expect(switchTo('ssh')).rejects.toThrow('Select it again');
          expect(await readUrl()).toBe(HTTPS_URL);
          await expect(readCommand()).rejects.toThrow();
        });
      });

      it('puts back only the settings DevEye writes', async () => {
        await selectAlice();
        const planted = JSON.stringify({
          'core.sshCommand': [],
          'core.fsmonitor': ['planted'],
        });

        await git(PROJECT_A, 'config', 'deveye.previousconfig', planted);
        await service.reset(PROJECT_A);

        await expect(
          git(PROJECT_A, 'config', '--local', '--get', 'core.fsmonitor'),
        ).rejects.toThrow();
        await expect(readCommand()).rejects.toThrow();
      });

      it('takes the key away with an account that has none', async () => {
        addAccount('bob', { host: key.host });
        await selectAlice();
        sshKeys.findCommand.mockResolvedValue(null);

        expect(
          await service.select(PROJECT_A, {
            host: key.host,
            username: 'bob',
            replaceExisting: false,
          }),
        ).toMatchObject({ state: 'active', remotes: [{ auth: 'ssh-key' }] });
        await expect(readCommand()).rejects.toThrow();
      });

      it.each([
        'https://git.example.com/team/repo.git',
        'git@other.example.com:team/repo.git',
      ])('does not apply the key to %s alone', async (url) => {
        await setRemote(url);
        await selectAlice().catch(() => undefined);

        await expect(readCommand()).rejects.toThrow();
      });

      it.each([
        [
          { state: 'other-account', username: 'mallory' },
          'signs in as mallory, not as alice',
        ],
        [{ state: 'rejected', username: null }, 'does not accept the SSH key'],
        [{ state: 'unknown-host', username: null }, 'not trusted yet'],
        [{ state: 'changed-host', username: null }, 'unexpected identity'],
        [{ state: 'unreachable', username: null }, 'could not be reached'],
      ] as const)('explains a failed sign-in: %j', async (result, message) => {
        await selectAlice();
        sshKeys.check.mockResolvedValue({
          ...result,
          hostFingerprint: null,
          canForgetHost: false,
        });

        expect(await service.check(PROJECT_A)).toEqual({
          isConnected: false,
          remote: 'origin',
          message: expect.stringContaining(message) as string,
        });
      });
    });

    it('configures no login for a plain HTTP remote', async () => {
      addAccount('alice', { host: 'git.example.com' });
      await git(
        PROJECT_A,
        'remote',
        'set-url',
        'origin',
        'http://git.example.com/team/repo.git',
      );

      const result = await service.select(PROJECT_A, {
        host: 'git.example.com',
        username: 'alice',
        replaceExisting: false,
      });

      expect(result).toMatchObject({
        email: 'alice@example.com',
        remotes: [{ auth: 'insecure' }],
      });
      expect(await git(PROJECT_A, 'config', '--local', '--list')).not.toMatch(
        /^credential\./m,
      );
    });

    it('points out credentials in the remote URL without returning them', async () => {
      addAccount('alice');
      await git(
        PROJECT_A,
        'remote',
        'set-url',
        'origin',
        `http://eve:url-secret@${host}/repo-1`,
      );

      const result = await select(PROJECT_A, 'alice');

      expect(result.remotes).toMatchObject([{ auth: 'url' }]);
      expect(JSON.stringify(result)).not.toContain('url-secret');
    });
  });

  describe('existing repository config', () => {
    beforeEach(async () => {
      await git(PROJECT_A, 'config', 'user.name', 'Own Name');
      await git(PROJECT_A, 'config', 'user.email', 'own@example.com');
      await git(
        PROJECT_A,
        'config',
        '--add',
        `credential.http://${host}.helper`,
        '',
      );
      await git(
        PROJECT_A,
        'config',
        '--add',
        `credential.http://${host}.helper`,
        'store',
      );
    });

    it('is detected and not overwritten without confirmation', async () => {
      addAccount('alice');

      await expect(service.find(PROJECT_A)).resolves.toMatchObject({
        hasCustomConfig: true,
        email: 'own@example.com',
      });
      await expect(select(PROJECT_A, 'alice')).rejects.toThrow(
        ConflictException,
      );
      expect(
        await git(PROJECT_A, 'config', '--local', '--get', 'user.email'),
      ).toBe('own@example.com');
    });

    it('is put back after switching accounts several times', async () => {
      addAccount('alice');
      addAccount('bob');
      const before = await git(PROJECT_A, 'config', '--local', '--list');

      await select(PROJECT_A, 'alice', true);
      await select(PROJECT_A, 'bob');
      await service.reset(PROJECT_A);

      const sorted = (list: string) => list.split('\n').sort();
      expect(
        sorted(await git(PROJECT_A, 'config', '--local', '--list')),
      ).toEqual(sorted(before));
      await expect(service.find(PROJECT_A)).resolves.toMatchObject({
        account: null,
        state: 'none',
      });
    });
  });

  it('removes the credentials of the previous host when the account changes host', async () => {
    addAccount('alice');
    addAccount('bob', { host: 'gitlab.example.com' });
    await select(PROJECT_A, 'alice');
    await git(
      PROJECT_A,
      'remote',
      'set-url',
      'origin',
      'https://gitlab.example.com/team/repo.git',
    );

    await service.select(PROJECT_A, {
      host: 'gitlab.example.com',
      username: 'bob',
      replaceExisting: false,
    });

    const config = await git(
      PROJECT_A,
      'config',
      '--local',
      '--get-regexp',
      '^credential\\.',
    );
    expect(config).toContain(
      'credential.https://gitlab.example.com.username bob',
    );
    expect(config).not.toContain(host);
  });
});
