import {
  type TGitAccount,
  type TGitAccountKey,
  type TGitCommitIdentity,
  type TGitGlobalDefault,
  type TGitGlobalIdentity,
  type TGitIdentityOption,
  type TManualGitAccountPayload,
  type TSetGitAccountIdentityPayload,
  MANUAL_GIT_SOURCE,
} from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { runTool } from '../common/run-tool.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { requireCommitIdentity } from './git-account.identity.js';
import {
  readGlobalIdentity,
  replaceGlobalIdentity,
} from './git-global-identity.js';
import { findGlobalPushers } from './git-global-pushers.js';
import { readProviderIdentities } from './git-identity-providers.js';
import { toAccountId } from './logins/git-logins.parser.js';
import { GitLoginsService } from './logins/git-logins.service.js';

// A site that could not answer is not asked again on every request.
const DEFAULT_IDENTITY_REUSE_MS = 5 * 60_000;

type TDefaultIdentity = {
  identity: Promise<TGitCommitIdentity | null>;
  startedAt: number;
};

@Injectable()
export class GitAccountsService {
  private readonly defaultIdentities = new Map<string, TDefaultIdentity>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly gitLoginsService: GitLoginsService,
  ) {}

  // Detected logins plus accounts DevEye already knows, so a signed-out account stays visible.
  async findAll(): Promise<TGitAccount[]> {
    const [logins, stored] = await Promise.all([
      this.gitLoginsService.findAll(),
      this.prisma.gitAccount.findMany(),
    ]);

    const accounts = new Map<string, TGitAccount>();

    for (const account of stored) {
      const { host, username, name, email, isManual, sshKeyPath } = account;

      accounts.set(toAccountId({ host, username }), {
        host,
        username,
        name,
        email,
        sources: isManual ? [MANUAL_GIT_SOURCE] : [],
        hasSshKey: Boolean(sshKeyPath),
      });
    }

    const signedIn = await Promise.all(
      logins.map(async (login): Promise<TGitAccount> => {
        const known = accounts.get(toAccountId(login));
        const account = {
          ...login,
          username: known?.username ?? login.username,
          name: known?.name ?? null,
          email: known?.email ?? null,
          hasSshKey: known?.hasSshKey ?? false,
        };

        return account.email
          ? account
          : { ...account, ...(await this.findDefaultIdentity(account)) };
      }),
    );

    for (const account of signedIn) {
      accounts.set(toAccountId(account), account);
    }

    return [...accounts.values()].sort((a, b) =>
      toAccountId(a).localeCompare(toAccountId(b)),
    );
  }

  async findOne(key: TGitAccountKey): Promise<TGitAccount> {
    const account = await this.findKnown(key);

    if (!account) {
      throw new NotFoundException(
        `${key.username} on ${key.host} is not a known Git account.`,
      );
    }

    return account;
  }

  // For a login DevEye cannot detect. It only describes the account, so it signs nobody in.
  async add({
    name,
    email,
    ...key
  }: TManualGitAccountPayload): Promise<TGitAccount> {
    const known = await this.findKnown(key);

    if (known && known.sources.length > 0) throw accountExistsError(known);

    const { host, username } = known ?? key;

    await this.prisma.gitAccount.upsert({
      where: toUniqueKey({ host, username }),
      create: { host, username, name, email, isManual: true },
      update: { name, email, isManual: true },
    });

    return this.findOne(key);
  }

  async update(
    key: TGitAccountKey,
    data: TManualGitAccountPayload,
  ): Promise<TGitAccount> {
    const account = await this.findManual(key);
    const isOtherAccount = toAccountId(account) !== toAccountId(data);

    if (isOtherAccount) {
      const known = await this.findKnown(data);

      if (known) throw accountExistsError(known);

      await this.requireUnused(account);
    }

    await this.prisma.gitAccount.update({
      where: toUniqueKey(account),
      // An SSH key belongs to the old account, so it must not follow.
      data: isOtherAccount ? { ...data, sshKeyPath: null } : data,
    });

    return this.findOne(data);
  }

  async remove(key: TGitAccountKey): Promise<null> {
    const account = await this.findManual(key);

    await this.requireUnused(account);
    await this.prisma.gitAccount.delete({ where: toUniqueKey(account) });

    return null;
  }

  async setIdentity({
    name,
    email,
    ...key
  }: TSetGitAccountIdentityPayload): Promise<TGitAccount> {
    const { host, username } = await this.findOne(key);

    await this.prisma.gitAccount.upsert({
      where: toUniqueKey({ host, username }),
      create: { host, username, name, email },
      update: { name, email },
    });

    return this.findOne(key);
  }

  async findIdentityOptions(
    key: TGitAccountKey,
  ): Promise<TGitIdentityOption[]> {
    const options = await readProviderIdentities(await this.findOne(key));

    if (options.length > 0) return options;

    // Not tied to the account, so it is only a last resort.
    const { name, email } = await readGlobalIdentity();

    return name && email
      ? [
          {
            name,
            email: email.toLowerCase(),
            source: 'Global Git config',
            isFallback: true,
          },
        ]
      : [];
  }

  async findGlobal(): Promise<TGitGlobalDefault> {
    const [identity, all] = await Promise.all([
      readGlobalIdentity(),
      this.findAll(),
    ]);
    const signedIn = all.filter(({ sources }) => sources.length > 0);

    return { ...identity, pushers: await findGlobalPushers(signedIn) };
  }

  async setGlobal(key: TGitAccountKey): Promise<TGitGlobalIdentity> {
    const account = await this.findOne(key);

    await replaceGlobalIdentity(requireCommitIdentity(account), async () => {
      if (account.sources.includes('GitHub CLI')) {
        await makeActiveInGithubCli(account);
      }
    });

    return readGlobalIdentity();
  }

  // Requests at the same time share one answer, so a late one cannot replace what the user saved.
  private findDefaultIdentity(
    account: TGitAccount,
  ): Promise<TGitCommitIdentity | null> {
    const id = toAccountId(account);
    const last = this.defaultIdentities.get(id);

    if (last && Date.now() - last.startedAt < DEFAULT_IDENTITY_REUSE_MS) {
      return last.identity;
    }

    const identity = this.saveDefaultIdentity(account);

    this.defaultIdentities.set(id, { identity, startedAt: Date.now() });
    identity.catch(() => this.defaultIdentities.delete(id));

    return identity;
  }

  // A new account starts with the name and email its site reports for it.
  private async saveDefaultIdentity(
    account: TGitAccount,
  ): Promise<TGitCommitIdentity | null> {
    const [option] = await readProviderIdentities(account);

    if (!option) return null;

    const { host, username } = account;
    const { name, email } = option;

    await this.prisma.gitAccount.upsert({
      where: toUniqueKey({ host, username }),
      create: { host, username, name, email },
      update: { name, email },
    });

    return { name, email };
  }

  private async findKnown(key: TGitAccountKey) {
    const accounts = await this.findAll();

    return accounts.find((item) => toAccountId(item) === toAccountId(key));
  }

  private async findManual(key: TGitAccountKey) {
    const account = await this.findOne(key);

    if (!account.sources.includes(MANUAL_GIT_SOURCE)) {
      throw new ConflictException(
        `${account.username} on ${account.host} was not added manually.`,
      );
    }

    return account;
  }

  // A project that uses the account keeps its settings, so it has to let go of the account first.
  private async requireUnused(account: TGitAccount) {
    const { projects } = await this.prisma.gitAccount.findUniqueOrThrow({
      where: toUniqueKey(account),
      select: { projects: { select: { name: true } } },
    });

    if (projects.length === 0) return;

    const names = projects.map((project) => project.name).join(', ');

    throw new ConflictException(
      `${account.username} is used by ${names}. Choose another account there first.`,
    );
  }
}

function toUniqueKey({ host, username }: TGitAccountKey) {
  return { host_username: { host, username } };
}

function accountExistsError({ host, username }: TGitAccountKey) {
  return new ConflictException(
    `${username} on ${host} is already in your Git accounts.`,
  );
}

async function makeActiveInGithubCli({ host, username }: TGitAccountKey) {
  try {
    await runTool('gh', [
      'auth',
      'switch',
      `--hostname=${host}`,
      `--user=${username}`,
    ]);
  } catch {
    throw new ServiceUnavailableException(
      `GitHub CLI could not make ${username} its active account.`,
    );
  }
}
