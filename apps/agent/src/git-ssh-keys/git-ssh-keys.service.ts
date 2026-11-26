import type {
  TChooseSshKeyPayload,
  TGitAccountKey,
  TGitSshKey,
  TSshKeyFile,
} from '@dcc/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GitAccountsService } from '../git-accounts/git-accounts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { findKeyFiles, generateKey, inspectKey } from './ssh-key.files.js';

@Injectable()
export class GitSshKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gitAccountsService: GitAccountsService,
  ) {}

  findFiles(): Promise<TSshKeyFile[]> {
    return findKeyFiles();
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

    return this.save(account, await generateKey(account));
  }

  async choose({ path, ...key }: TChooseSshKeyPayload): Promise<TGitSshKey> {
    const account = await this.gitAccountsService.findOne(key);
    const files = await findKeyFiles();

    // Only listed files, so a request cannot point DCC at any other file.
    if (!files.some((file) => file.path === path)) {
      throw new NotFoundException('This SSH key was not found.');
    }

    await this.requireFree(account, path);

    return this.save(account, path);
  }

  // Only the account lets go of the key. Its files stay where they are.
  async forget(key: TGitAccountKey): Promise<null> {
    const { host, username } = await this.gitAccountsService.findOne(key);

    await this.prisma.gitAccount.updateMany({
      where: { host, username },
      data: { sshKeyPath: null },
    });

    return null;
  }

  private async findPath({ host, username }: TGitAccountKey) {
    const account = await this.prisma.gitAccount.findUnique({
      where: { host_username: { host, username } },
      select: { sshKeyPath: true },
    });

    return account?.sshKeyPath ?? null;
  }

  // A site accepts a key for one account only, so sharing it would sign in as the other one.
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

    return inspectKey(sshKeyPath);
  }
}
