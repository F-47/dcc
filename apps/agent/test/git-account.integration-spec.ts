import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import request from 'supertest';
import { GitLoginsService } from '../src/git-accounts/logins/git-logins.service.js';
import { GitSshKeysService } from '../src/git-ssh-keys/git-ssh-keys.service.js';
import { ProjectGitAccountModule } from '../src/project-git-account/project-git-account.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

const git = promisify(execFile);

describe('Project Git account (integration)', () => {
  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({
      imports: [ProjectGitAccountModule],
    });
    vi.spyOn(testApp.app.get(GitLoginsService), 'findAll').mockResolvedValue(
      [],
    );
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('requires confirmation before replacing a local identity and restores it on reset', async () => {
    const { app, directory } = testApp!;
    const path = join(directory, 'repository');
    const otherPath = join(directory, 'other');
    await mkdir(path);
    await mkdir(otherPath);
    for (const cwd of [path, otherPath]) {
      await git('git', ['init', '--initial-branch=main'], { cwd });
      await git('git', ['config', '--local', 'user.name', 'Original Name'], {
        cwd,
      });
      await git(
        'git',
        ['config', '--local', 'user.email', 'original@example.com'],
        { cwd },
      );
    }
    const created = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Repository', path })
      .expect(201);
    const { id } = created.body as { id: number };
    const account = {
      host: 'example.test',
      username: 'alice',
      name: 'Alice Example',
      email: 'alice@example.test',
    };
    await request(app.getHttpServer())
      .post('/api/git-accounts')
      .send(account)
      .expect(201);
    const url = `/api/projects/${id}/git/account`;
    const selection = { host: account.host, username: account.username };

    await request(app.getHttpServer())
      .put(url)
      .send({ ...selection, replaceExisting: false })
      .expect(409);
    expect(
      (
        await git('git', ['config', '--local', '--get', 'user.name'], {
          cwd: path,
        })
      ).stdout.trim(),
    ).toBe('Original Name');

    await request(app.getHttpServer())
      .put(url)
      .send({ ...selection, replaceExisting: true })
      .expect(200);
    expect(
      (
        await git('git', ['config', '--local', '--get', 'user.name'], {
          cwd: path,
        })
      ).stdout.trim(),
    ).toBe('Alice Example');
    expect(
      (
        await git('git', ['config', '--local', '--get', 'user.email'], {
          cwd: path,
        })
      ).stdout.trim(),
    ).toBe('alice@example.test');
    const selected = await request(app.getHttpServer()).get(url).expect(200);
    expect(selected.body).toMatchObject({
      account: selection,
      state: 'active',
    });
    expect(
      (
        await git('git', ['config', '--local', '--get', 'user.name'], {
          cwd: otherPath,
        })
      ).stdout.trim(),
    ).toBe('Original Name');

    await request(app.getHttpServer()).delete(url).expect(200);
    expect(
      (
        await git('git', ['config', '--local', '--get', 'user.name'], {
          cwd: path,
        })
      ).stdout.trim(),
    ).toBe('Original Name');
    expect(
      (
        await git('git', ['config', '--local', '--get', 'user.email'], {
          cwd: path,
        })
      ).stdout.trim(),
    ).toBe('original@example.com');
    const reset = await request(app.getHttpServer()).get(url).expect(200);
    expect(reset.body).toMatchObject({ account: null });
  }, 30000);

  it('preserves the HTTPS remote when SSH is rejected and switches after SSH succeeds', async () => {
    const { app, directory } = testApp!;
    const path = join(directory, 'repository');
    await mkdir(path);
    await git('git', ['init', '--initial-branch=main'], { cwd: path });
    const httpsUrl = 'https://example.test/team/repo.git';
    await git('git', ['remote', 'add', 'origin', httpsUrl], { cwd: path });
    const created = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Repository', path })
      .expect(201);
    const { id } = created.body as { id: number };
    const account = {
      host: 'example.test',
      username: 'alice',
      name: 'Alice Example',
      email: 'alice@example.test',
    };
    await request(app.getHttpServer())
      .post('/api/git-accounts')
      .send(account)
      .expect(201);
    const keys = app.get(GitSshKeysService);
    vi.spyOn(keys, 'findCommand').mockResolvedValue('ssh -F test-config');
    vi.spyOn(keys, 'prepare').mockResolvedValue();
    vi.spyOn(keys, 'isPrepared').mockResolvedValue(true);
    const check = vi
      .spyOn(keys, 'checkKnown')
      .mockResolvedValue({
        state: 'rejected',
        username: null,
        hostFingerprint: null,
        canForgetHost: false,
      });
    const url = `/api/projects/${id}/git/account`;
    await request(app.getHttpServer())
      .put(url)
      .send({
        host: account.host,
        username: account.username,
        replaceExisting: false,
      })
      .expect(200);

    await request(app.getHttpServer())
      .put(`${url}/remote`)
      .send({ remote: 'origin', protocol: 'ssh' })
      .expect(409);
    expect(
      (
        await git('git', ['remote', 'get-url', 'origin'], { cwd: path })
      ).stdout.trim(),
    ).toBe(httpsUrl);
    check.mockResolvedValue({
      state: 'connected',
      username: 'alice',
      hostFingerprint: null,
      canForgetHost: false,
    });
    const switched = await request(app.getHttpServer())
      .put(`${url}/remote`)
      .send({ remote: 'origin', protocol: 'ssh' })
      .expect(200);
    expect(switched.body).toMatchObject({
      state: 'active',
      remotes: [{ name: 'origin', protocol: 'ssh', auth: 'account' }],
    });
    expect(
      (
        await git('git', ['remote', 'get-url', 'origin'], { cwd: path })
      ).stdout.trim(),
    ).toBe('git@example.test:team/repo.git');
    expect(
      (
        await git('git', ['config', '--local', '--get', 'core.sshCommand'], {
          cwd: path,
        })
      ).stdout.trim(),
    ).toBe('ssh -F test-config');

    await request(app.getHttpServer())
      .put(`${url}/remote`)
      .send({ remote: 'origin', protocol: 'https' })
      .expect(200);
    expect(
      (
        await git('git', ['remote', 'get-url', 'origin'], { cwd: path })
      ).stdout.trim(),
    ).toBe(httpsUrl);
    await expect(
      git('git', ['config', '--local', '--get', 'core.sshCommand'], {
        cwd: path,
      }),
    ).rejects.toThrow();
  }, 30000);
});
