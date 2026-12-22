import { execFile } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import request from 'supertest';
import { GitModule } from '../src/git/git.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

const git = promisify(execFile);

describe('Project Git (integration)', () => {
  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [GitModule] });
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  async function createRepository(name: string) {
    const { app, directory } = testApp!;
    const path = join(directory, name);
    await mkdir(path);
    await git('git', ['init', '--initial-branch=main'], { cwd: path });
    const response = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name, path })
      .expect(201);
    return { path, id: (response.body as { id: number }).id };
  }

  async function commit(path: string, message: string) {
    await git('git', ['add', '--all'], { cwd: path });
    await git(
      'git',
      [
        '-c',
        'user.name=Test User',
        '-c',
        'user.email=test@example.com',
        'commit',
        '-m',
        message,
      ],
      { cwd: path },
    );
  }

  it('reports untracked, staged, and subsequently modified files', async () => {
    const { app, directory } = testApp!;
    const projectPath = join(directory, 'repository');
    await mkdir(projectPath);
    await git('git', ['init', '--initial-branch=main'], { cwd: projectPath });
    const created = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Repository', path: projectPath })
      .expect(201);
    const { id } = created.body as { id: number };
    const statusUrl = `/api/projects/${id}/git/status`;

    const clean = await request(app.getHttpServer()).get(statusUrl).expect(200);
    expect(clean.body).toMatchObject({
      isGitRepository: true,
      branch: 'main',
      isClean: true,
      files: [],
    });

    await writeFile(join(projectPath, 'notes.txt'), 'First version\n');
    const untracked = await request(app.getHttpServer())
      .get(statusUrl)
      .expect(200);
    expect(untracked.body).toMatchObject({
      isClean: false,
      files: [{ path: 'notes.txt', status: '??' }],
    });

    await git('git', ['add', '--', 'notes.txt'], { cwd: projectPath });
    const staged = await request(app.getHttpServer())
      .get(statusUrl)
      .expect(200);
    expect(staged.body).toMatchObject({
      isClean: false,
      files: [{ path: 'notes.txt', status: 'A ' }],
    });

    await writeFile(join(projectPath, 'notes.txt'), 'Second version\n');
    const modified = await request(app.getHttpServer())
      .get(statusUrl)
      .expect(200);
    expect(modified.body).toMatchObject({
      files: [{ path: 'notes.txt', status: 'AM' }],
    });
  });

  it('reports a project folder that is not a repository and rejects a missing project', async () => {
    const { app, directory } = testApp!;
    const projectPath = join(directory, 'plain-folder');
    await mkdir(projectPath);
    const created = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Plain folder', path: projectPath })
      .expect(201);
    const { id } = created.body as { id: number };

    const status = await request(app.getHttpServer())
      .get(`/api/projects/${id}/git/status`)
      .expect(200);
    expect(status.body).toMatchObject({
      isGitRepository: false,
      branch: null,
      isClean: null,
      files: [],
    });
    await request(app.getHttpServer())
      .get('/api/projects/99999/git/status')
      .expect(404);
  });

  it('lists branches, identifies the current branch, and reports detached HEAD', async () => {
    const { app } = testApp!;
    const { path, id } = await createRepository('branches');
    await writeFile(join(path, 'file.txt'), 'hello');
    await commit(path, 'Initial commit');
    await git('git', ['switch', '-c', 'feature'], { cwd: path });

    const branches = await request(app.getHttpServer())
      .get(`/api/projects/${id}/git/branches`)
      .expect(200);
    expect(branches.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'main',
          type: 'LOCAL',
          isCurrent: false,
        }),
        expect.objectContaining({
          name: 'feature',
          type: 'LOCAL',
          isCurrent: true,
        }),
      ]),
    );
    const status = await request(app.getHttpServer())
      .get(`/api/projects/${id}/git/status`)
      .expect(200);
    expect(status.body).toMatchObject({ branch: 'feature', isDetached: false });

    await git('git', ['checkout', '--detach', 'HEAD'], { cwd: path });
    const detached = await request(app.getHttpServer())
      .get(`/api/projects/${id}/git/status`)
      .expect(200);
    expect(detached.body).toMatchObject({ branch: null, isDetached: true });
  });

  it('returns commit history in order, supports pagination and rejects unknown branches', async () => {
    const { app } = testApp!;
    const { path, id } = await createRepository('history');
    const commitsUrl = `/api/projects/${id}/git/commits`;
    const empty = await request(app.getHttpServer())
      .get(commitsUrl)
      .expect(200);
    expect(empty.body).toMatchObject({
      items: [],
      pagination: { hasMore: false },
    });

    await writeFile(join(path, 'file.txt'), 'First');
    await commit(path, 'First commit');
    await writeFile(join(path, 'file.txt'), 'Second');
    await commit(path, 'Second commit');
    const first = await request(app.getHttpServer())
      .get(commitsUrl)
      .query({ branch: 'main', limit: 1, offset: 0 })
      .expect(200);
    expect(first.body).toMatchObject({
      items: [{ message: 'Second commit', author: 'Test User' }],
      pagination: { limit: 1, offset: 0, hasMore: true },
    });
    const second = await request(app.getHttpServer())
      .get(commitsUrl)
      .query({ limit: 1, offset: 1 })
      .expect(200);
    expect(second.body).toMatchObject({
      items: [{ message: 'First commit' }],
      pagination: { limit: 1, offset: 1, hasMore: false },
    });
    await request(app.getHttpServer())
      .get(commitsUrl)
      .query({ branch: 'missing' })
      .expect(404);
  });

  it('reports modifications, deletions, and staged renames of tracked files', async () => {
    const { app } = testApp!;
    const { path, id } = await createRepository('changes');
    await writeFile(join(path, 'modify.txt'), 'old');
    await writeFile(join(path, 'delete.txt'), 'old');
    await writeFile(join(path, 'rename.txt'), 'old');
    await commit(path, 'Initial files');
    await writeFile(join(path, 'modify.txt'), 'new');
    await rm(join(path, 'delete.txt'));
    await git('git', ['mv', 'rename.txt', 'renamed.txt'], { cwd: path });

    const status = await request(app.getHttpServer())
      .get(`/api/projects/${id}/git/status`)
      .expect(200);
    expect(status.body).toMatchObject({ isClean: false });
    const body = status.body as { files: unknown[] };
    expect(body.files).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'modify.txt', status: ' M' }),
        expect.objectContaining({ path: 'delete.txt', status: ' D' }),
        expect.objectContaining({
          path: 'renamed.txt',
          originalPath: 'rename.txt',
          status: 'R ',
        }),
      ]),
    );
  });

  it('returns each project’s own repository status', async () => {
    const { app } = testApp!;
    const first = await createRepository('first');
    const second = await createRepository('second');
    await writeFile(join(first.path, 'first.txt'), 'first');
    await writeFile(join(second.path, 'second.txt'), 'second');
    await git('git', ['add', '--', 'second.txt'], { cwd: second.path });

    const firstStatus = await request(app.getHttpServer())
      .get(`/api/projects/${first.id}/git/status`)
      .expect(200);
    const secondStatus = await request(app.getHttpServer())
      .get(`/api/projects/${second.id}/git/status`)
      .expect(200);
    expect(firstStatus.body).toMatchObject({
      files: [{ path: 'first.txt', status: '??' }],
    });
    expect(secondStatus.body).toMatchObject({
      files: [{ path: 'second.txt', status: 'A ' }],
    });
  });
});
