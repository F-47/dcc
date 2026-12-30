import type {
  TGitAccount,
  TGitAccountKey,
  TRemoveGitLoginQuery,
} from '@deveye/shared';
import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { errorCodeOf } from '../../common/file-checks.js';
import { toAccountId } from './git-logins.parser.js';
import { GIT_LOGIN_STORES, type TGitLoginStore } from './git-logins.stores.js';

export type TGitLogin = TGitAccountKey & Pick<TGitAccount, 'sources'>;

// Logins also change outside DevEye, so a search is only reused for the steps of one user action.
const SEARCH_REUSE_MS = 5_000;

type TSearch = { logins: Promise<TGitLogin[]>; finishedAt: number | null };

@Injectable()
export class GitLoginsService {
  private readonly logger = new Logger(GitLoginsService.name);
  private lastSearch: TSearch | null = null;

  findAll(): Promise<TGitLogin[]> {
    if (this.lastSearch && isReusable(this.lastSearch)) {
      return this.lastSearch.logins;
    }

    const search: TSearch = { logins: this.search(), finishedAt: null };

    this.lastSearch = search;
    search.logins.then(
      () => {
        search.finishedAt = Date.now();
      },
      () => {
        if (this.lastSearch === search) this.lastSearch = null;
      },
    );

    return search.logins;
  }

  forgetFinishedSearch(): void {
    if (this.lastSearch?.finishedAt) this.lastSearch = null;
  }

  private async search(): Promise<TGitLogin[]> {
    const found = await Promise.all(
      GIT_LOGIN_STORES.map(async (store) =>
        (await this.findInStore(store)).map((login) => ({
          ...login,
          sources: [store.source],
        })),
      ),
    );

    const logins = new Map<string, TGitLogin>();

    for (const login of found.flat()) {
      const id = toAccountId(login);
      const known = logins.get(id);

      if (!known) {
        logins.set(id, login);
        continue;
      }

      known.sources = [...new Set([...known.sources, ...login.sources])];
    }

    return [...logins.values()].map((login) => ({
      ...login,
      sources: removeDuplicateSources(login),
    }));
  }

  // Only a login that is really in the store is removed, then checked to be gone.
  async remove({ source, ...login }: TRemoveGitLoginQuery): Promise<null> {
    const store = GIT_LOGIN_STORES.find((item) => item.source === source);

    if (!store?.remove || !(await this.isInStore(store, login))) {
      throw new NotFoundException(
        `${login.username} on ${login.host} was not found in ${source}.`,
      );
    }

    const failure = await store.remove(login).then(
      () => null,
      (error: unknown) => String(errorCodeOf(error)),
    );

    // A search that started before this still has the removed login.
    this.lastSearch = null;

    if (failure !== null || (await this.isInStore(store, login))) {
      this.logger.warn(`${source} failed to remove a login (${failure})`);

      throw new ServiceUnavailableException(
        `${source} could not fully remove ${login.username} on ${login.host}.`,
      );
    }

    return null;
  }

  private async isInStore(store: TGitLoginStore, login: TGitAccountKey) {
    const logins = await this.findInStore(store);

    return logins.some((found) => toAccountId(found) === toAccountId(login));
  }

  private async findInStore(store: TGitLoginStore): Promise<TGitAccountKey[]> {
    try {
      return await store.find();
    } catch (error) {
      this.logger.debug(
        `No logins read from ${store.source} (${String(errorCodeOf(error))})`,
      );

      return [];
    }
  }
}

function isReusable({ finishedAt }: TSearch) {
  return finishedAt === null || Date.now() - finishedAt < SEARCH_REUSE_MS;
}

// On Windows, Git Credential Manager keeps its logins in Windows Credential Manager,
// so listing both would show one saved login twice.
function removeDuplicateSources({ sources }: TGitLogin) {
  return sources.includes('Windows Credential Manager')
    ? sources.filter((source) => source !== 'Git Credential Manager')
    : sources;
}
