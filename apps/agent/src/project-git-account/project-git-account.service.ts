import type {
  TGitAccount,
  TGitAccountKey,
  TGitConnectionCheck,
  TRepositoryAccount,
  TRepositoryRemote,
  TSelectGitAccountPayload,
} from '@dcc/shared';
import { ConflictException, Injectable } from '@nestjs/common';
import { findExecutable, runTool } from '../common/run-tool.js';
import { requireCommitIdentity } from '../git-accounts/git-account.identity.js';
import { GitAccountsService } from '../git-accounts/git-accounts.service.js';
import { toAccountId } from '../git-accounts/logins/git-logins.parser.js';
import { GitCommands } from '../git/git.commands.js';
import { GitService } from '../git/git.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  GitConfigService,
  isSameValues,
  type TGitConfig,
} from '../git/git-config.service.js';
import { GitRemotesService, type TNamedRemote } from './git-remotes.service.js';
import { buildAccountConfig } from './project-git-account.config.js';

const CHECK_TIMEOUT_MS = 12_000;
const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

// Reading a public repository needs no login, pushing always does. This dry run matches no ref,
// so it authenticates for a push without sending anything.
const CHECK_ARGS = [
  'push',
  '--dry-run',
  '--porcelain',
  '--no-verify',
  '--end-of-options',
];
const NO_REFS = 'refs/dcc/none/*:refs/dcc/none/*';

@Injectable()
export class ProjectGitAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gitService: GitService,
    private readonly gitAccountsService: GitAccountsService,
    private readonly gitConfig: GitConfigService,
    private readonly gitRemotes: GitRemotesService,
    private readonly gitCommands: GitCommands,
  ) {}

  async find(projectId: number): Promise<TRepositoryAccount | null> {
    const path = await this.gitService.getProjectPath(projectId);

    return (await this.gitService.isGitRepository(path))
      ? this.read(projectId, path)
      : null;
  }

  async select(
    projectId: number,
    { replaceExisting, ...key }: TSelectGitAccountPayload,
  ): Promise<TRepositoryAccount> {
    const path = await this.gitService.getRepositoryPath(projectId);
    const account = await this.gitAccountsService.findOne(key);
    const remotes = await this.gitRemotes.findAll(path);
    const config = await this.buildConfig(account, remotes);

    if (!replaceExisting && (await this.wouldReplace(path, config))) {
      throw new ConflictException(
        'This repository already has its own Git identity or credentials. Confirm to replace them.',
      );
    }

    await this.gitConfig.apply(path, config);
    await this.prisma.project.update({
      where: { id: projectId },
      data: {
        gitAccount: {
          connect: {
            host_username: { host: account.host, username: account.username },
          },
        },
      },
    });

    return this.read(projectId, path);
  }

  async reset(projectId: number): Promise<TRepositoryAccount> {
    const path = await this.gitService.getRepositoryPath(projectId);

    await this.gitConfig.restore(path);
    await this.prisma.project.update({
      where: { id: projectId },
      data: { gitAccount: { disconnect: true } },
    });

    return this.read(projectId, path);
  }

  // Contacts the remote, so it only runs when the user asks for it.
  async check(projectId: number): Promise<TGitConnectionCheck> {
    const path = await this.gitService.getRepositoryPath(projectId);
    const [remote] = await this.gitRemotes.findAll(path);

    if (!remote) {
      throw new ConflictException('This repository has no remote to check.');
    }

    try {
      await runTool('git', [...CHECK_ARGS, remote.name, NO_REFS], {
        cwd: path,
        timeout: CHECK_TIMEOUT_MS,
      });

      return { isConnected: true, remote: remote.name, message: null };
    } catch (error) {
      return {
        isConnected: false,
        remote: remote.name,
        message: this.describeCheckFailure(error),
      };
    }
  }

  // Git exits with a code when the remote refuses, and is killed when it takes too long.
  private describeCheckFailure(error: unknown): string {
    const { code, killed } = error as { code?: unknown; killed?: boolean };

    if (killed) return 'The remote did not answer in time.';
    if (typeof code !== 'number') throw error;

    const lines = withoutCredentials(this.gitCommands.getStderr(error))
      .split(/\r?\n/)
      .filter(Boolean);

    return lines.at(-1) ?? 'Git could not connect to the remote.';
  }

  private async read(
    projectId: number,
    path: string,
  ): Promise<TRepositoryAccount> {
    const [project, config, remotes] = await Promise.all([
      this.prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { gitAccount: { select: { host: true, username: true } } },
      }),
      this.gitConfig.readSnapshot(path),
      this.gitRemotes.findAll(path),
    ]);
    const selected = project.gitAccount;
    const { user, localKeys, backup } = config;
    const identityAndLoginKeys = [
      'user.name',
      'user.email',
      ...credentialOrigins(remotes).flatMap(credentialKeys),
    ];

    return {
      account: selected,
      state: selected ? await this.readState(path, selected, remotes) : 'none',
      ...user,
      hasCustomConfig:
        backup === null &&
        identityAndLoginKeys.some((key) => localKeys.includes(key)),
      hasCustomLogin: localKeys.some(
        (key) =>
          key.startsWith('credential.') &&
          !(selected && backup && key in backup),
      ),
      hasPreviousConfig: Object.values(backup ?? {}).some(
        (values) => values.length > 0,
      ),
      remotes: remotes.map((remote) => toRepositoryRemote(remote, selected)),
    };
  }

  private async readState(
    path: string,
    key: TGitAccountKey,
    remotes: TNamedRemote[],
  ): Promise<TRepositoryAccount['state']> {
    const account = await this.gitAccountsService.findOne(key);

    if (account.sources.length === 0) return 'signed-out';

    try {
      const config = await this.buildConfig(account, remotes);
      const current = await this.gitConfig.readLocal(path, Object.keys(config));

      return isSameConfig(current, config) ? 'active' : 'changed';
    } catch (error) {
      // The account can no longer be applied here, for example after its remote was replaced.
      if (error instanceof ConflictException) return 'changed';

      throw error;
    }
  }

  private async buildConfig(
    account: TGitAccount,
    remotes: TNamedRemote[],
  ): Promise<TGitConfig> {
    const identity = requireCommitIdentity(account);
    const config = buildAccountConfig(
      { ...account, ...identity },
      findOrigins(account, remotes),
      { gh: await findExecutable('gh'), glab: await findExecutable('glab') },
    );

    if (!config) {
      throw new ConflictException(
        `The tool that keeps the login of ${account.username} was not found.`,
      );
    }

    return config;
  }

  private async wouldReplace(path: string, config: TGitConfig) {
    if (await this.gitConfig.isManaged(path)) return false;

    const current = await this.gitConfig.readLocal(path, Object.keys(config));

    return Object.entries(current).some(
      ([key, values]) =>
        values.length > 0 && !isSameValues(values, config[key]),
    );
  }
}

function findOrigins({ host }: TGitAccountKey, remotes: TNamedRemote[]) {
  if (remotes.length === 0) return [`https://${host}`];

  const matching = remotes.filter((remote) => remote.host === host);

  if (matching.length === 0) {
    throw new ConflictException(`This repository has no remote on ${host}.`);
  }

  return credentialOrigins(matching);
}

function toRepositoryRemote(
  remote: TNamedRemote,
  selected: TGitAccountKey | null,
): TRepositoryRemote {
  return {
    name: remote.name,
    host: remote.host,
    auth: readAuth(remote, selected),
  };
}

function readAuth(
  { protocol, host, username, hasPassword }: TNamedRemote,
  selected: TGitAccountKey | null,
): TRepositoryRemote['auth'] {
  if (protocol === 'ssh') return 'ssh-key';
  if (hasPassword) return 'url';
  if (!isSafeForLogin({ protocol, host })) return 'insecure';
  if (!selected || selected.host !== host) return 'default';

  // Git prefers a username in the URL over the configured one.
  const isOtherUser =
    username !== null &&
    toAccountId({ host, username }) !== toAccountId(selected);

  return isOtherUser ? 'url' : 'account';
}

// Plain HTTP would show the login to anyone on the network, so it is only for this computer.
function isSafeForLogin({
  protocol,
  host,
}: Pick<TNamedRemote, 'protocol' | 'host'>) {
  return (
    protocol === 'https' || (protocol === 'http' && LOOPBACK_HOST.test(host))
  );
}

function credentialOrigins(remotes: TNamedRemote[]) {
  return [
    ...new Set(
      remotes
        .filter(isSafeForLogin)
        .map(({ protocol, host }) => `${protocol}://${host}`),
    ),
  ];
}

function credentialKeys(origin: string) {
  return [`credential.${origin}.helper`, `credential.${origin}.username`];
}

function isSameConfig(a: TGitConfig, b: TGitConfig) {
  return Object.keys(b).every((key) => isSameValues(a[key], b[key]));
}

function withoutCredentials(text: string) {
  return text.replace(/\/\/[^@/\s]+@/g, '//');
}
