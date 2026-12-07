import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GitConfigService } from './git-config.service.js';

const GIT_TRANSACTION = { timeout: 30_000 };

export type TAttachedProject = { id: number; path: string };

@Injectable()
export class GitConfigReleaseService {
  private readonly logger = new Logger(GitConfigReleaseService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gitConfig: GitConfigService,
  ) {}

  // Worktrees of one repository share a single Git config, so it is only put back once no other project uses it.
  async release<T>(
    project: TAttachedProject,
    detach: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const shouldRestore = await this.isOnlyUserOfGitConfig(project);

    return this.prisma.$transaction(async (tx) => {
      const result = await detach(tx);

      if (shouldRestore) await this.restore(project);

      return result;
    }, GIT_TRANSACTION);
  }

  // Deleting an account leaves its backup in the repository, so projects without an account are released too.
  private async isOnlyUserOfGitConfig({
    id,
    path,
  }: TAttachedProject): Promise<boolean> {
    const store = await this.gitConfig.findStore(path);

    if (store === null) return false;

    const others = await this.prisma.project.findMany({
      where: { id: { not: id }, gitAccountId: { not: null } },
      select: { path: true },
    });
    const otherStores = await Promise.all(
      others.map((other) => this.gitConfig.findStore(other.path)),
    );

    return !otherStores.includes(store);
  }

  private async restore({ id, path }: TAttachedProject) {
    try {
      await this.gitConfig.restore(path);
    } catch (error) {
      this.logger.error(`Git config of project ${id} was not restored`, error);

      throw new ServiceUnavailableException(
        "The project's previous Git settings could not be put back, so it was kept as it is. Try again.",
        { cause: error },
      );
    }
  }
}
