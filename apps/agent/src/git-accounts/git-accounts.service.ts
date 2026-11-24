import type {
  TGitAccount,
  TGitAccountKey,
  TGitGlobalIdentity,
  TGitIdentityOption,
  TSetGitAccountIdentityPayload,
} from '@dcc/shared';
import {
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
import { readProviderIdentities } from './git-identity-providers.js';
import { toAccountId } from './logins/git-logins.parser.js';
import { GitLoginsService } from './logins/git-logins.service.js';

@Injectable()
export class GitAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gitLoginsService: GitLoginsService,
  ) {}

  // Detected logins plus accounts DCC already knows, so a signed-out account stays visible.
  async findAll(): Promise<TGitAccount[]> {
    const [logins, stored] = await Promise.all([
      this.gitLoginsService.findAll(),
      this.prisma.gitAccount.findMany(),
    ]);

    const accounts = new Map<string, TGitAccount>();

    for (const { host, username, name, email } of stored) {
      accounts.set(toAccountId({ host, username }), {
        host,
        username,
        name,
        email,
        sources: [],
      });
    }

    for (const login of logins) {
      const known = accounts.get(toAccountId(login));

      accounts.set(toAccountId(login), {
        ...login,
        username: known?.username ?? login.username,
        name: known?.name ?? null,
        email: known?.email ?? null,
      });
    }

    return [...accounts.values()].sort((a, b) =>
      toAccountId(a).localeCompare(toAccountId(b)),
    );
  }

  async findOne(key: TGitAccountKey): Promise<TGitAccount> {
    const account = (await this.findAll()).find(
      (item) => toAccountId(item) === toAccountId(key),
    );

    if (!account) {
      throw new NotFoundException(
        `${key.username} on ${key.host} is not a known Git account.`,
      );
    }

    return account;
  }

  async setIdentity({
    name,
    email,
    ...key
  }: TSetGitAccountIdentityPayload): Promise<TGitAccount> {
    const { host, username } = await this.findOne(key);

    await this.prisma.gitAccount.upsert({
      where: { host_username: { host, username } },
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

  async findGlobal(): Promise<TGitGlobalIdentity> {
    return readGlobalIdentity();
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
