import type {
  TGitAccount,
  TGitAccountKey,
  TRemoveGitLoginQuery,
} from '@dcc/shared';
import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { toAccountId } from './git-logins.parser.js';
import { GIT_LOGIN_STORES, type TGitLoginStore } from './git-logins.stores.js';

export type TGitLogin = TGitAccountKey & Pick<TGitAccount, 'sources'>;

@Injectable()
export class GitLoginsService {
  private readonly logger = new Logger(GitLoginsService.name);
  private currentSearch: Promise<TGitLogin[]> | null = null;

  // Asking every tool is slow, and opening a project needs the answer several times at once.
  findAll(): Promise<TGitLogin[]> {
    const search =
      this.currentSearch ??
      this.search().finally(() => {
        if (this.currentSearch === search) this.currentSearch = null;
      });

    this.currentSearch = search;

    return search;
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
      sources: withoutSharedStore(login),
    }));
  }

  // Only a login that is really in the store is removed, then checked to be gone.
  async remove({ source, ...login }: TRemoveGitLoginQuery): Promise<null> {
    const store = GIT_LOGIN_STORES.find((item) => item.source === source);

    if (!store || !(await this.isInStore(store, login))) {
      throw new NotFoundException(
        `${login.username} on ${login.host} was not found in ${source}.`,
      );
    }

    const failure = await store.remove(login).then(
      () => null,
      (error: unknown) => describeCode(error),
    );

    // A search that started before this still has the removed login.
    this.currentSearch = null;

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

  // Any of these tools may be missing, which must not hide what the others know.
  private async findInStore(store: TGitLoginStore): Promise<TGitAccountKey[]> {
    try {
      return await store.find();
    } catch (error) {
      this.logger.debug(
        `No logins read from ${store.source} (${describeCode(error)})`,
      );

      return [];
    }
  }
}

// On Windows, Git Credential Manager keeps its logins in Windows Credential Manager,
// so listing both would show one saved login twice.
function withoutSharedStore({ sources }: TGitLogin) {
  return sources.includes('Windows Credential Manager')
    ? sources.filter((source) => source !== 'Git Credential Manager')
    : sources;
}

function describeCode(error: unknown) {
  return String((error as { code?: unknown } | null)?.code);
}
