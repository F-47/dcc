import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { GitAccountsService } from './git-accounts.service.js';
import {
  readGlobalIdentity,
  replaceGlobalIdentity,
} from './git-global-identity.js';
import { readProviderIdentities } from './git-identity-providers.js';
import type {
  GitLoginsService,
  TGitLogin,
} from './logins/git-logins.service.js';
import { runTool } from '../common/run-tool.js';

vi.mock('./git-identity-providers.js', () => ({
  readProviderIdentities: vi.fn(),
}));
vi.mock('./git-global-identity.js', () => ({
  readGlobalIdentity: vi.fn(),
  replaceGlobalIdentity: vi.fn(),
}));
vi.mock('../common/run-tool.js', () => ({ runTool: vi.fn() }));

const login = (host: string, username: string): TGitLogin => ({
  host,
  username,
  sources: ['GitHub CLI'],
});

describe('GitAccountsService', () => {
  const findMany = vi.fn();
  const upsert = vi.fn();
  const findLogins = vi.fn();

  let service: GitAccountsService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new GitAccountsService(
      { gitAccount: { findMany, upsert } } as unknown as PrismaService,
      { findAll: findLogins } as unknown as GitLoginsService,
    );
    findMany.mockResolvedValue([]);
    findLogins.mockResolvedValue([]);
    vi.mocked(readProviderIdentities).mockResolvedValue([]);
  });

  describe('default identity', () => {
    const key = { host: 'github.com', username: 'Octo-1' };
    const identity = { name: 'F', email: 'f@x.dev' };

    beforeEach(() => {
      findLogins.mockResolvedValue([login(key.host, key.username)]);
      vi.mocked(readProviderIdentities).mockResolvedValue([
        { ...identity, source: 'GitHub' },
        { name: 'F', email: 'other@x.dev', source: 'GitHub' },
      ]);
    });

    it('saves the first identity the site reports, asking once', async () => {
      const [first, second] = await Promise.all([
        service.findAll(),
        service.findAll(),
      ]);

      expect(first).toMatchObject([identity]);
      expect(second).toMatchObject([identity]);
      expect(readProviderIdentities).toHaveBeenCalledOnce();
      expect(upsert).toHaveBeenCalledExactlyOnceWith({
        where: { host_username: key },
        create: { ...key, ...identity },
        update: identity,
      });
    });

    it('keeps an identity that is already saved', async () => {
      findMany.mockResolvedValue([{ ...key, name: 'Me', email: 'me@x.dev' }]);

      await expect(service.findAll()).resolves.toMatchObject([
        { name: 'Me', email: 'me@x.dev' },
      ]);
      expect(readProviderIdentities).not.toHaveBeenCalled();
      expect(upsert).not.toHaveBeenCalled();
    });

    it('asks again only after a while when the site reports nothing', async () => {
      vi.useFakeTimers();

      try {
        vi.mocked(readProviderIdentities).mockResolvedValue([]);

        await service.findAll();
        await service.findAll();
        expect(readProviderIdentities).toHaveBeenCalledOnce();

        vi.advanceTimersByTime(5 * 60_000);
        await service.findAll();
        expect(readProviderIdentities).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('leaves the identity of a detected login empty when its site reports none', async () => {
    findLogins.mockResolvedValue([login('github.com', 'Octo-1')]);

    await expect(service.findAll()).resolves.toEqual([
      {
        host: 'github.com',
        username: 'Octo-1',
        sources: ['GitHub CLI'],
        name: null,
        email: null,
        hasSshKey: false,
      },
    ]);
  });

  it('keeps the same username on two hosts apart', async () => {
    findLogins.mockResolvedValue([
      login('gitlab.com', 'grace.h'),
      login('gitlab.example.com', 'grace.h'),
    ]);

    await expect(service.findAll()).resolves.toHaveLength(2);
  });

  it('adds the stored identity to a login spelled with other letter case', async () => {
    findLogins.mockResolvedValue([login('github.com', 'octo-1')]);
    findMany.mockResolvedValue([
      { host: 'github.com', username: 'Octo-1', name: 'F', email: 'f@x.dev' },
    ]);

    await expect(service.findAll()).resolves.toMatchObject([
      { username: 'Octo-1', email: 'f@x.dev', sources: ['GitHub CLI'] },
    ]);
  });

  it('keeps a known account that is no longer signed in', async () => {
    findMany.mockResolvedValue([
      { host: 'github.com', username: 'Octo-1', name: 'F', email: 'f@x.dev' },
    ]);

    await expect(service.findAll()).resolves.toMatchObject([
      { username: 'Octo-1', sources: [] },
    ]);
  });

  describe('findIdentityOptions', () => {
    const key = { host: 'github.com', username: 'Octo-1' };
    const fallback = {
      name: 'Global',
      email: 'global@x.dev',
      source: 'Global Git config',
      isFallback: true,
    };

    beforeEach(() => {
      findLogins.mockResolvedValue([login(key.host, key.username)]);
      vi.mocked(readGlobalIdentity).mockResolvedValue({
        name: fallback.name,
        email: fallback.email,
      });
    });

    it('offers only what the site reports when it reports something', async () => {
      const option = { name: 'F', email: 'f@x.dev', source: 'GitHub' };
      vi.mocked(readProviderIdentities).mockResolvedValue([option]);

      await expect(service.findIdentityOptions(key)).resolves.toEqual([option]);
    });

    it('offers the global identity as a fallback otherwise', async () => {
      vi.mocked(readProviderIdentities).mockResolvedValue([]);

      await expect(service.findIdentityOptions(key)).resolves.toEqual([
        fallback,
      ]);
    });
  });

  describe('setGlobal', () => {
    const key = { host: 'github.com', username: 'Octo-1' };
    const stored = { ...key, name: 'F', email: 'f@x.dev' };

    beforeEach(() => {
      findLogins.mockResolvedValue([login(key.host, key.username)]);
      findMany.mockResolvedValue([stored]);
      vi.mocked(replaceGlobalIdentity).mockImplementation(
        (_identity, afterWrite) => afterWrite(),
      );
    });

    it('also makes a GitHub CLI account the active one', async () => {
      await service.setGlobal(key);

      expect(replaceGlobalIdentity).toHaveBeenCalledWith(
        { name: 'F', email: 'f@x.dev' },
        expect.any(Function),
      );
      expect(runTool).toHaveBeenCalledWith('gh', [
        'auth',
        'switch',
        '--hostname=github.com',
        '--user=Octo-1',
      ]);
    });

    it('leaves GitHub CLI alone for an account it does not keep', async () => {
      findLogins.mockResolvedValue([
        {
          ...login(key.host, key.username),
          sources: ['Windows Credential Manager'],
        },
      ]);

      await service.setGlobal(key);

      expect(runTool).not.toHaveBeenCalled();
    });

    it('reports when GitHub CLI cannot switch', async () => {
      vi.mocked(runTool).mockRejectedValue(new Error('gh'));

      await expect(service.setGlobal(key)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it.each([
      ['is signed out', [], [stored]],
      [
        'has no commit email',
        [login(key.host, key.username)],
        [{ ...stored, email: null }],
      ],
    ])('refuses an account that %s', async (_case, logins, accounts) => {
      findLogins.mockResolvedValue(logins);
      findMany.mockResolvedValue(accounts);

      await expect(service.setGlobal(key)).rejects.toThrow(ConflictException);
      expect(replaceGlobalIdentity).not.toHaveBeenCalled();
    });
  });

  it('does not store an identity for an account that was never detected', async () => {
    await expect(
      service.setIdentity({
        host: 'github.com',
        username: 'eve',
        name: 'Eve',
        email: 'eve@x.dev',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(upsert).not.toHaveBeenCalled();
  });
});
