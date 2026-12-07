import type { TGitAccountKey } from '@dcc/shared';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GitLoginsService } from './git-logins.service.js';
import { GIT_LOGIN_STORES, type TGitLoginStore } from './git-logins.stores.js';

vi.mock('./git-logins.stores.js', () => ({ GIT_LOGIN_STORES: [] }));

const HOST = 'github.com';

function createStore(source: TGitLoginStore['source'], usernames: string[]) {
  let logins: TGitAccountKey[] = usernames.map((username) => ({
    host: HOST,
    username,
  }));

  return {
    source,
    find: vi.fn(() => Promise.resolve(logins)),
    remove: vi.fn(({ username }: { username: string }) => {
      logins = logins.filter((login) => login.username !== username);
      return Promise.resolve();
    }),
  };
}

describe('GitLoginsService', () => {
  let service: GitLoginsService;

  const useStores = (...stores: TGitLoginStore[]) => {
    GIT_LOGIN_STORES.splice(0, GIT_LOGIN_STORES.length, ...stores);
  };

  beforeEach(() => {
    service = new GitLoginsService();
    useStores();
  });

  it('lists a login found in several places once', async () => {
    useStores(
      createStore('GitHub CLI', ['Octo-1']),
      createStore('Git Credential Manager', ['octo-1']),
    );

    await expect(service.findAll()).resolves.toEqual([
      {
        host: HOST,
        username: 'Octo-1',
        sources: ['GitHub CLI', 'Git Credential Manager'],
      },
    ]);
  });

  it('names the shared Windows store once', async () => {
    useStores(
      createStore('Git Credential Manager', ['Octo-1']),
      createStore('Windows Credential Manager', ['Octo-1']),
    );

    await expect(service.findAll()).resolves.toMatchObject([
      { sources: ['Windows Credential Manager'] },
    ]);
  });

  it('still lists the others when a tool is missing', async () => {
    useStores(
      {
        source: 'GitHub CLI',
        find: () => Promise.reject(new Error('ENOENT')),
        remove: vi.fn(),
      },
      createStore('Windows Credential Manager', ['bob']),
    );

    await expect(service.findAll()).resolves.toMatchObject([
      { username: 'bob' },
    ]);
  });

  it('removes a login only from the chosen place', async () => {
    const github = createStore('GitHub CLI', ['Octo-1', 'bob']);
    const manager = createStore('Git Credential Manager', ['Octo-1']);
    useStores(github, manager);

    await service.remove({
      host: HOST,
      username: 'Octo-1',
      source: 'GitHub CLI',
    });

    await expect(service.findAll()).resolves.toMatchObject([
      { username: 'bob', sources: ['GitHub CLI'] },
      { username: 'Octo-1', sources: ['Git Credential Manager'] },
    ]);
    expect(manager.remove).not.toHaveBeenCalled();
  });

  it('does not run the tool for a login that is not there', async () => {
    const store = createStore('GitHub CLI', ['bob']);
    useStores(store);

    await expect(
      service.remove({ host: HOST, username: 'eve', source: 'GitHub CLI' }),
    ).rejects.toThrow(NotFoundException);
    expect(store.remove).not.toHaveBeenCalled();
  });

  it.each([
    ['fails', () => Promise.reject(new Error('denied'))],
    ['leaves the login behind', () => Promise.resolve()],
  ])('reports a tool that %s', async (_case, remove) => {
    useStores({ ...createStore('GitHub CLI', ['bob']), remove });

    await expect(
      service.remove({ host: HOST, username: 'bob', source: 'GitHub CLI' }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
