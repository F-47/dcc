import type { TStats } from '@deveye/shared';
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RepositoryActivityReader } from '../src/stats/repository-activity.js';
import { StatsModule } from '../src/stats/stats.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

const exec = promisify(execFile);

describe('Dashboard stats (integration)', () => {
  let fixture: TIntegrationApp;

  beforeEach(async () => {
    fixture = await createIntegrationApp({ imports: [StatsModule] });
    vi.setSystemTime(new Date(2026, 2, 9, 12));
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await fixture?.close();
  });

  it('deduplicates personal commits and keeps results from healthy projects when a repository fails', async () => {
    const { app } = fixture;
    const prisma = app.get(PrismaService);
    const repos = app.get(RepositoryActivityReader);
    const project = await prisma.project.create({
      data: {
        name: 'App',
        path: 'app',
        metadata: { create: { language: 'TypeScript, CSS' } },
        packages: { create: [{ path: 'api', language: 'JavaScript' }] },
      },
    });
    await prisma.project.create({
      data: {
        name: 'Mirror',
        path: 'mirror',
        packages: {
          create: [
            { path: 'first', language: 'TypeScript' },
            { path: 'second', language: 'TypeScript' },
          ],
        },
      },
    });
    await prisma.project.createMany({
      data: [
        { name: 'Broken checkout', path: 'broken' },
        { name: 'Plain folder', path: 'plain' },
      ],
    });
    await prisma.gitAccount.create({
      data: { host: 'github.com', username: 'me', email: 'other@example.test' },
    });
    const sharedCommit = {
      hash: 'shared',
      authorEmail: 'ME@example.test',
      date: new Date(2026, 2, 8, 12),
    };
    vi.spyOn(repos, 'readGlobalEmail').mockResolvedValue('me@example.test');
    vi.spyOn(repos, 'read').mockImplementation((path) => {
      switch (path) {
        case 'app':
          return Promise.resolve({
            changedFiles: 2,
            unpushedCommits: 1,
            commits: [
              sharedCommit,
              {
                hash: 'account',
                authorEmail: 'other@example.test',
                date: new Date(2026, 2, 7, 12),
              },
              {
                hash: 'teammate',
                authorEmail: 'colleague@example.test',
                date: new Date(2026, 2, 9, 10),
              },
            ],
          });
        case 'mirror':
          return Promise.resolve({
            changedFiles: 0,
            unpushedCommits: 0,
            commits: [sharedCommit],
          });
        case 'broken':
          return Promise.reject(new Error('Repository is inaccessible'));
        default:
          return Promise.resolve(null);
      }
    });

    const response = await request(app.getHttpServer())
      .get('/api/stats')
      .expect(200);
    const stats = response.body as TStats;

    expect(stats.commits).toEqual({ thisWeek: 0, lastWeek: 2 });
    expect(stats.streak).toEqual({ current: 2, best: 2 });
    expect(stats.heatmap.slice(-3)).toEqual([
      { date: '2026-03-07', count: 1, level: 1 },
      { date: '2026-03-08', count: 1, level: 1 },
      { date: '2026-03-09', count: 0, level: 0 },
    ]);
    expect(stats.skippedProjects).toBe(1);
    expect(stats.unsaved).toEqual({
      total: 1,
      items: [
        {
          projectId: project.id,
          name: 'App',
          changedFiles: 2,
          unpushedCommits: 1,
        },
      ],
    });
    expect(stats.languages).toEqual([
      { language: 'TypeScript', count: 2 },
      { language: 'CSS', count: 1 },
    ]);
  });

  it('reads a real checkout before the first commit and distinguishes local commits from remote refs', async () => {
    const directory = join(fixture.directory, 'repo');
    await mkdir(directory);
    const config = join(fixture.directory, 'gitconfig');
    await writeFile(config, '');
    vi.stubEnv('GIT_CONFIG_GLOBAL', config);
    vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
    const repository = fixture.app.get(RepositoryActivityReader);
    const git = (...args: string[]) => exec('git', args, { cwd: directory });
    const since = new Date(0);

    await git('init', '--quiet', '--template=');
    await writeFile(join(directory, 'work.txt'), 'first version');
    await expect(repository.read(directory, since)).resolves.toMatchObject({
      commits: [],
      changedFiles: 1,
      unpushedCommits: 0,
    });

    await git('add', 'work.txt');
    await git(
      '-c',
      'user.name=Stats Fixture',
      '-c',
      'user.email=author@example.test',
      '-c',
      'commit.gpgSign=false',
      'commit',
      '--quiet',
      '-m',
      'First commit',
    );
    const { stdout: head } = await git('rev-parse', 'HEAD');
    await expect(repository.read(directory, since)).resolves.toMatchObject({
      commits: [{ hash: head.trim(), authorEmail: 'author@example.test' }],
      changedFiles: 0,
      unpushedCommits: 1,
    });

    await git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    await writeFile(join(directory, 'work.txt'), 'working copy draft');
    await expect(repository.read(directory, since)).resolves.toMatchObject({
      commits: [{ hash: head.trim() }],
      changedFiles: 1,
      unpushedCommits: 0,
    });
  });

  it('refreshes cached totals and separates overdue todos from those due today', async () => {
    const { app } = fixture;
    const prisma = app.get(PrismaService);
    const project = await prisma.project.create({
      data: { name: 'App', path: 'app' },
    });
    const repos = app.get(RepositoryActivityReader);
    vi.spyOn(repos, 'readGlobalEmail').mockResolvedValue(null);
    const read = vi.spyOn(repos, 'read').mockResolvedValue(null);
    const http = request(app.getHttpServer());
    await http.get('/api/stats').expect(200);
    await prisma.projectTodo.createMany({
      data: [
        ...[1, 2, 3, 4, 5, 6].map((day) => ({
          projectId: project.id,
          title: `Overdue ${day}`,
          dueDate: new Date(Date.UTC(2026, 2, day, 23, 59, 59)),
        })),
        {
          projectId: project.id,
          title: 'Due today',
          dueDate: new Date('2026-03-09T23:59:59Z'),
        },
        {
          projectId: project.id,
          title: 'Done',
          isCompleted: true,
          completedAt: new Date(2026, 2, 9, 0),
          dueDate: new Date('2026-03-08T23:59:59Z'),
        },
      ],
    });

    const cached = await http.get('/api/stats').expect(200);
    expect((cached.body as TStats).todos.overdue.total).toBe(0);
    expect(read).toHaveBeenCalledTimes(1);

    const fresh = await http
      .get('/api/stats')
      .query({ fresh: 'true' })
      .expect(200);
    const { todos } = fresh.body as TStats;
    expect(todos.doneThisWeek).toBe(1);
    expect(todos.overdue.total).toBe(6);
    expect(
      todos.overdue.items.map(({ title, projectName }) => [title, projectName]),
    ).toEqual([
      ['Overdue 1', 'App'],
      ['Overdue 2', 'App'],
      ['Overdue 3', 'App'],
      ['Overdue 4', 'App'],
      ['Overdue 5', 'App'],
    ]);

    vi.setSystemTime(new Date(2026, 2, 9, 12, 5));
    await http.get('/api/stats').expect(200);
    expect(read).toHaveBeenCalledTimes(3);
  });
});
