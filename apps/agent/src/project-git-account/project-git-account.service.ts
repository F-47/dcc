import type {
  TGitAccount,
  TGitAccountKey,
  TGitConnectionCheck,
  TRepositoryAccount,
  TRepositoryRemote,
  TSelectGitAccountPayload,
  TSshKeyCheck,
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
  type TGitConfigSnapshot,
} from '../git/git-config.service.js';
import { GitSshKeysService } from '../git-ssh-keys/git-ssh-keys.service.js';
import { toSshHost } from '../git-ssh-keys/ssh-account.config.js';
import { GitRemotesService, type TNamedRemote } from './git-remotes.service.js';
import { buildAccountConfig } from './project-git-account.config.js';

const CHECK_TIMEOUT_MS = 12_000;
const SSH_COMMAND = 'core.sshCommand';
const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

// Reading a public repository needs no login, pushing always does. This dry run would delete a ref that
// does not exist, so it signs in for a push without sending anything. A pattern that matches no ref would
// fail over SSH while the repository has no branches.
const CHECK_ARGS = [
  'push',
  '--dry-run',
  '--porcelain',
  '--no-verify',
  '--end-of-options',
];
const NO_REFS = ':refs/dcc/none';

@Injectable()
export class ProjectGitAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gitService: GitService,
    private readonly gitAccountsService: GitAccountsService,
    private readonly gitConfig: GitConfigService,
    private readonly gitRemotes: GitRemotesService,
    private readonly gitCommands: GitCommands,
    private readonly gitSshKeys: GitSshKeysService,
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

    if (SSH_COMMAND in config) await this.gitSshKeys.prepare(account);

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
    const { account, remotes } = await this.read(projectId, path);
    const [remote] = remotes;

    if (!remote) {
      throw new ConflictException('This repository has no remote to check.');
    }

    // Git only says that it was refused. The site says who it takes the key for.
    const usesSshKey = remote.protocol === 'ssh' && remote.auth === 'account';
    const signIn =
      account && usesSshKey ? await this.gitSshKeys.check(account) : null;

    if (account && signIn && signIn.state !== 'connected') {
      return {
        isConnected: false,
        remote: remote.name,
        message: describeSignIn(signIn, account),
      };
    }

    const failure = await this.findPushFailure(path, remote.name);
    const message =
      failure !== null && signIn?.username
        ? `Signed in as ${signIn.username}, but Git was refused: ${failure}`
        : failure;

    return { isConnected: failure === null, remote: remote.name, message };
  }

  private async findPushFailure(
    path: string,
    remote: string,
  ): Promise<string | null> {
    try {
      await runTool('git', [...CHECK_ARGS, remote, NO_REFS], {
        cwd: path,
        timeout: CHECK_TIMEOUT_MS,
      });

      return null;
    } catch (error) {
      return this.describeCheckFailure(error);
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
    const usesSshKey = hasSshKeyApplied(config);
    const identityAndLoginKeys = [
      'user.name',
      'user.email',
      ...credentialOrigins(remotes).flatMap(credentialKeys),
      ...(remotes.some(({ protocol }) => protocol === 'ssh')
        ? [SSH_COMMAND.toLowerCase()]
        : []),
    ];

    return {
      account: selected,
      state: selected
        ? await this.readState(path, selected, remotes, usesSshKey)
        : 'none',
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
      remotes: remotes.map((remote) =>
        toRepositoryRemote(remote, selected, usesSshKey),
      ),
    };
  }

  private async readState(
    path: string,
    key: TGitAccountKey,
    remotes: TNamedRemote[],
    usesSshKey: boolean,
  ): Promise<TRepositoryAccount['state']> {
    const account = await this.gitAccountsService.findOne(key);

    if (account.sources.length === 0) return 'signed-out';

    try {
      const config = await this.buildConfig(account, remotes);
      const current = await this.gitConfig.readLocal(path, Object.keys(config));
      const needsSshKey = SSH_COMMAND in config;
      const isApplied =
        isSameConfig(current, config) &&
        usesSshKey === needsSshKey &&
        (!needsSshKey || (await this.gitSshKeys.isPrepared(account)));

      return isApplied ? 'active' : 'changed';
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

    const sshCommand = remotes.some((remote) => isSshRemoteOf(remote, account))
      ? await this.gitSshKeys.findCommand(account)
      : null;

    return sshCommand === null
      ? config
      : { ...config, [SSH_COMMAND]: [sshCommand] };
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

function findOrigins(account: TGitAccountKey, remotes: TNamedRemote[]) {
  const { host } = account;

  if (remotes.length === 0) return [`https://${host}`];

  const matching = remotes.filter(
    (remote) => remote.host === host || isSshRemoteOf(remote, account),
  );

  if (matching.length === 0) {
    throw new ConflictException(`This repository has no remote on ${host}.`);
  }

  return credentialOrigins(matching);
}

function toRepositoryRemote(
  remote: TNamedRemote,
  selected: TGitAccountKey | null,
  usesSshKey: boolean,
): TRepositoryRemote {
  return {
    name: remote.name,
    protocol: remote.protocol,
    host: remote.host,
    urlHost: remote.urlHost,
    auth: readAuth(remote, selected, usesSshKey),
  };
}

// An alias keeps the key the user gave it, so only the host itself gets the key of the account.
function isSshRemoteOf(
  { protocol, urlHost }: TNamedRemote,
  account: TGitAccountKey,
) {
  return protocol === 'ssh' && urlHost === toSshHost(account);
}

// Whether the SSH command in the repository is the one DCC wrote, not what it replaced.
function hasSshKeyApplied({ backup, sshCommand }: TGitConfigSnapshot) {
  return (
    backup !== null &&
    SSH_COMMAND in backup &&
    sshCommand !== null &&
    !isSameValues([sshCommand], backup[SSH_COMMAND])
  );
}

function describeSignIn(
  { state, username }: TSshKeyCheck,
  account: TGitAccountKey,
) {
  switch (state) {
    case 'other-account':
      return `The SSH key signs in as ${username}, not as ${account.username}.`;
    case 'rejected':
      return `${account.host} does not accept the SSH key of ${account.username}. Add its public key there.`;
    case 'unknown-host':
      return `${account.host} is not trusted yet. Test the SSH key on the Git accounts page first.`;
    case 'changed-host':
      return `${account.host} shows another identity than before, so it was not connected.`;
    default:
      return `${account.host} could not be reached over SSH.`;
  }
}

function readAuth(
  remote: TNamedRemote,
  selected: TGitAccountKey | null,
  usesSshKey: boolean,
): TRepositoryRemote['auth'] {
  const { protocol, host, username, hasPassword } = remote;

  if (protocol === 'ssh') {
    return usesSshKey && selected && isSshRemoteOf(remote, selected)
      ? 'account'
      : 'ssh-key';
  }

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
