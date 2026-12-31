import {
  gitAccountKeySchema,
  toSshHost,
  type TChooseSshKeyPayload,
  type TDeleteSshKeyQuery,
  type TDiscoverSsh,
  type TGitAccountKey,
  type TGitSshKey,
  type TSshDiscovery,
  type TSshKeyCheck,
  type TSshKeyFile,
  type TSshKeyUsage,
  type TTrustSshHostPayload,
} from '@deveye/shared';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { shellQuote } from '../common/run-tool.js';
import { GitCommands } from '../git/git.commands.js';
import { GitConfigService } from '../git/git-config.service.js';
import { GitAccountsService } from '../git-accounts/git-accounts.service.js';
import { toAccountId } from '../git-accounts/logins/git-logins.parser.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseGitRemote } from '../project-git-account/git-remote.parser.js';
import {
  accountConfigPath,
  findConnection,
  isAccountConfigCurrent,
  writeAccountConfig,
} from './ssh-account.config.js';
import { findSshCommand } from './ssh-client.js';
import {
  forgetHost,
  isImpostor,
  scanHostKey,
  trustHostKey,
} from './ssh-host-keys.js';
import { checkKey } from './keys/ssh-key.check.js';
import { discoverAccounts, findSites } from './keys/ssh-key.discovery.js';
import {
  deleteKey,
  findKeyFiles,
  generateKey,
  inspectKey,
} from './keys/ssh-key.files.js';
import { SSH_COMMAND } from '../git/account-config-keys.js';

const REMOTE_URL_KEYS = String.raw`^remote\..*\.(push)?url$`;

type TKeyListener = (account: TGitAccountKey) => Promise<void>;

@Injectable()
export class GitSshKeysService {
  private readonly generating = new Set<string>();
  private readonly keyListeners: TKeyListener[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly gitAccountsService: GitAccountsService,
    private readonly gitConfig: GitConfigService,
    private readonly gitCommands: GitCommands,
  ) {}

  async findFiles(): Promise<TSshKeyFile[]> {
    const [files, accounts] = await Promise.all([
      findKeyFiles(),
      this.prisma.gitAccount.findMany({
        where: { sshKeyPath: { not: null } },
        select: { host: true, username: true, sshKeyPath: true },
      }),
    ]);

    return files.map((file) => ({
      ...file,
      usedBy: accounts
        .filter(({ sshKeyPath }) => sshKeyPath === file.path)
        .map(({ host, username }) => ({ host, username })),
    }));
  }

  // Only reads this computer's own settings. No site is contacted.
  async findSites(): Promise<string[]> {
    return (await this.findKnownSites()).map(({ host }) => host);
  }

  async discover({ path, host }: TDiscoverSsh): Promise<TSshDiscovery> {
    const [allFiles, known, sites] = await Promise.all([
      this.findFiles(),
      this.gitAccountsService.findAll(),
      host
        ? [{ host: toSshHost({ host }), keyPaths: null }]
        : this.findKnownSites(),
    ]);
    const files = allFiles.filter((file) => file.path === path);

    if (files.length === 0) {
      throw new NotFoundException('This SSH key was not found.');
    }

    const { accounts, ...discovery } = await discoverAccounts(files, sites);

    return {
      ...discovery,
      accounts: accounts.map(({ host, username, keyPaths }) => {
        const id = toAccountId({ host, username });
        // SSH doesn't use the port that an account's web address may have.
        const account = known.find(
          (item) => toAccountId({ ...item, host: toSshHost(item) }) === id,
        );

        return {
          // As DevEye already writes it, so both stay one account.
          host: account?.host ?? host,
          username: account?.username ?? username,
          isAdded: account !== undefined,
          keys: keyPaths.map((path) => ({
            path,
            isUsed: files.some(
              (file) =>
                file.path === path &&
                file.usedBy.some(
                  (user) =>
                    toAccountId({ ...user, host: toSshHost(user) }) === id,
                ),
            ),
          })),
        };
      }),
    };
  }

  private async findKnownSites() {
    const [known, projectHosts] = await Promise.all([
      this.gitAccountsService.findAll(),
      this.findProjectHosts(),
    ]);

    return findSites(
      known.map(({ host }) => host),
      projectHosts,
    );
  }

  private async findProjectHosts(): Promise<string[]> {
    const projects = await this.prisma.project.findMany({
      select: { path: true },
    });
    const outputs = await Promise.all(
      projects.map(({ path }) =>
        this.gitCommands
          .run(['config', '--local', '--get-regexp', REMOTE_URL_KEYS], path)
          .catch(() => ''),
      ),
    );
    const hosts = outputs
      .flatMap((output) => output.split('\n'))
      .map((line) => parseGitRemote(line.slice(line.indexOf(' ') + 1))?.host)
      .filter((host) => gitAccountKeySchema.shape.host.safeParse(host).success);

    return [...new Set(hosts)].filter((host) => host !== undefined);
  }

  // Accounts let go of the key first, so none of them is left with a key that is gone.
  async deleteFile({ path }: TDeleteSshKeyQuery): Promise<null> {
    const file = (await findKeyFiles()).find((item) => item.path === path);

    if (!file) throw new NotFoundException('This SSH key was not found.');

    if (!file.isGenerated) {
      throw new ForbiddenException(
        'Only keys that DevEye generated can be deleted.',
      );
    }

    const accounts = await this.prisma.gitAccount.findMany({
      where: { sshKeyPath: path },
      select: { host: true, username: true },
    });

    await this.prisma.gitAccount.updateMany({
      where: { sshKeyPath: path },
      data: { sshKeyPath: null },
    });
    await deleteKey(path);
    await this.notifyKeyChange(accounts);

    return null;
  }

  // Lets projects follow when the key of their account changes, without this module knowing them.
  onKeyChange(listener: TKeyListener): void {
    this.keyListeners.push(listener);
  }

  async findForAccount(key: TGitAccountKey): Promise<TGitSshKey | null> {
    const path = await this.findPath(
      await this.gitAccountsService.findOne(key),
    );

    return path === null ? null : inspectKey(path);
  }

  async generate(key: TGitAccountKey): Promise<TGitSshKey> {
    const account = await this.gitAccountsService.findOne(key);

    if ((await this.findPath(account)) !== null) {
      throw new ConflictException(
        `${account.username} already has an SSH key. Remove it from the account first.`,
      );
    }

    const id = toAccountId(account);

    // Two requests at once would leave a key that nobody uses.
    if (this.generating.has(id)) {
      throw new ConflictException('A key is already being generated.');
    }

    this.generating.add(id);

    try {
      return await this.save(account, await generateKey(account));
    } finally {
      this.generating.delete(id);
    }
  }

  async choose({ path, ...key }: TChooseSshKeyPayload): Promise<TGitSshKey> {
    const account = await this.gitAccountsService.findOne(key);
    const files = await findKeyFiles();

    // Only listed files, so a request cannot point DevEye at any other file.
    if (!files.some((file) => file.path === path)) {
      throw new NotFoundException('This SSH key was not found.');
    }

    await this.requireFree(account, path);

    return this.save(account, path);
  }

  // Contacts the site, so it only runs when the user asks for it.
  async check(key: TGitAccountKey): Promise<TSshKeyCheck> {
    return this.checkKnown(await this.gitAccountsService.findOne(key));
  }

  // For a caller that already found the account, so the logins are not searched again.
  async checkKnown(account: TGitAccountKey): Promise<TSshKeyCheck> {
    const path = await this.findPath(account);

    if (path === null) {
      throw new ConflictException(
        `${account.username} has no SSH key to check.`,
      );
    }

    // The way to reach the site may have changed since the key was chosen.
    await writeAccountConfig(account, path);

    return checkKey(account);
  }

  // The user confirmed a fingerprint, so only a server that still has it is trusted.
  async trustHost({
    hostFingerprint,
    ...key
  }: TTrustSshHostPayload): Promise<TSshKeyCheck> {
    const account = await this.gitAccountsService.findOne(key);
    const hostKey = await scanHostKey(await findConnection(account));

    if (
      hostKey?.fingerprint !== hostFingerprint ||
      isImpostor(toSshHost(account), hostKey)
    ) {
      throw new ConflictException(
        `${account.host} now shows another fingerprint, so it was not trusted.`,
      );
    }

    await trustHostKey(hostKey);

    return this.checkKnown(account);
  }

  // For a server that really was replaced. Its new identity has to be confirmed again.
  async forgetHost(key: TGitAccountKey): Promise<TSshKeyCheck> {
    const account = await this.gitAccountsService.findOne(key);

    await forgetHost(await findConnection(account));

    return this.checkKnown(account);
  }

  async findUsage(key: TGitAccountKey): Promise<TSshKeyUsage> {
    const { host, username } = await this.gitAccountsService.findOne(key);
    const command = await this.findCommand({ host, username });
    const projects = await this.prisma.project.findMany({
      where: { gitAccount: { host, username } },
      select: { name: true, path: true },
      orderBy: { name: 'asc' },
    });
    const usage = await Promise.all(
      projects.map(async ({ name, path }) =>
        command !== null && (await this.hasSshCommand(path, command))
          ? [name]
          : [],
      ),
    );

    return { projects: usage.flat() };
  }

  // What makes Git sign in with the key of the account, or null when it has none.
  async findCommand(account: TGitAccountKey): Promise<string | null> {
    if ((await this.findPath(account)) === null) return null;

    const config = accountConfigPath(account).replaceAll('\\', '/');

    return `${await findSshCommand()} -F ${shellQuote(config)}`;
  }

  // Makes the command of the account work, or says why it cannot.
  async prepare(account: TGitAccountKey): Promise<void> {
    const path = await this.findPath(account);

    if (path === null) return;

    const { state } = await inspectKey(path);

    if (state !== 'ready' && state !== 'passphrase') {
      throw new ConflictException(
        `The SSH key of ${account.username} cannot be used (${state}).`,
      );
    }

    await writeAccountConfig(account, path);
  }

  async isPrepared(account: TGitAccountKey): Promise<boolean> {
    const path = await this.findPath(account);

    if (path === null) return true;

    const { state } = await inspectKey(path);

    return (
      (state === 'ready' || state === 'passphrase') &&
      (await isAccountConfigCurrent(account, path))
    );
  }

  // Only the account lets go of the key. Its files stay where they are.
  async forget(key: TGitAccountKey): Promise<null> {
    const { host, username } = await this.gitAccountsService.findOne(key);

    await this.prisma.gitAccount.updateMany({
      where: { host, username },
      data: { sshKeyPath: null },
    });
    await this.notifyKeyChange([{ host, username }]);

    return null;
  }

  private async hasSshCommand(path: string, command: string) {
    // The folder may be gone, or not be a repository any more.
    if ((await this.gitConfig.findStore(path)) === null) return false;

    const config = await this.gitConfig.readLocal(path, [SSH_COMMAND]);

    return config[SSH_COMMAND].includes(command);
  }

  private async findPath({ host, username }: TGitAccountKey) {
    const account = await this.prisma.gitAccount.findUnique({
      where: { host_username: { host, username } },
      select: { sshKeyPath: true },
    });

    return account?.sshKeyPath ?? null;
  }

  private async requireFree({ host, username }: TGitAccountKey, path: string) {
    const other = await this.prisma.gitAccount.findFirst({
      where: { host, sshKeyPath: path, NOT: { username } },
    });

    if (other) {
      throw new ConflictException(
        `${other.username} on ${host} already uses this SSH key.`,
      );
    }
  }

  private async save({ host, username }: TGitAccountKey, sshKeyPath: string) {
    await this.prisma.gitAccount.upsert({
      where: { host_username: { host, username } },
      create: { host, username, sshKeyPath },
      update: { sshKeyPath },
    });
    await writeAccountConfig({ host, username }, sshKeyPath);
    await this.notifyKeyChange([{ host, username }]);

    return inspectKey(sshKeyPath);
  }

  private async notifyKeyChange(accounts: TGitAccountKey[]) {
    for (const account of accounts) {
      for (const listener of this.keyListeners) await listener(account);
    }
  }
}
