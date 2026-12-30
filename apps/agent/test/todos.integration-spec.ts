import type { INestApplication } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AgentTerminalsService } from '../src/agent-terminals/agent-terminals.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ProjectsModule } from '../src/projects/projects.module.js';
import * as issueClis from '../src/todos/issue-clis.js';
import type { TIssueCli, TRemoteIssue } from '../src/todos/issue-clis.js';
import { TodoIssuesService } from '../src/todos/todo-issues.service.js';
import { TodosModule } from '../src/todos/todos.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Project todos (integration)', () => {
  let app: INestApplication<App> | undefined;
  let directory: string;

  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({
      imports: [ProjectsModule, TodosModule],
    });
    app = testApp.app;
    directory = testApp.directory;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await testApp?.close();
    testApp = undefined;
    app = undefined;
  });

  async function createProject(name: string) {
    const path = join(directory, name);
    await mkdir(path);
    const response = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name, path })
      .expect(201);
    return (response.body as { id: number }).id;
  }

  async function linkIssue() {
    const projectId = await createProject('Project');
    const http = request(app!.getHttpServer());
    const prisma = app!.get(PrismaService);
    const issue: TRemoteIssue = {
      title: 'Original title',
      description: '',
      url: 'https://github.com/example/repo/issues/1',
      isClosed: false,
      updatedAt: new Date(0),
      closedAt: null,
      dueDate: undefined,
    };
    const todo = await prisma.projectTodo.create({
      data: {
        projectId,
        title: issue.title,
        issueUrl: issue.url,
      },
    });
    const update = vi.fn<TIssueCli['update']>().mockResolvedValue(undefined);
    const cli: TIssueCli = {
      source: 'GitHub CLI',
      update,
      get: () => Promise.resolve(issue),
      listAssigned: () => Promise.resolve([issue]),
      create: vi.fn(),
    };
    vi.spyOn(issueClis, 'findSignedInCli').mockResolvedValue(cli);
    vi.spyOn(app!.get(TodoIssuesService), 'findRepository').mockResolvedValue({
      cli,
      host: 'github.com',
      repository: 'example/repo',
    });
    const url = `/api/projects/${projectId}/todos`;
    return { http, prisma, todo, url, update };
  }

  it('creates, completes, reopens, and deletes a todo', async () => {
    const projectId = await createProject('Project');
    const url = `/api/projects/${projectId}/todos`;
    const created = await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Write documentation', dueDate: '2026-12-31' })
      .expect(201);
    const { id } = created.body as { id: number };
    expect(created.body).toMatchObject({
      projectId,
      title: 'Write documentation',
      isCompleted: false,
      completedAt: null,
      dueDate: '2026-12-31T23:59:59.000Z',
    });

    await request(app!.getHttpServer())
      .patch(`${url}/${id}/completion`)
      .send({ isCompleted: true })
      .expect(200);
    const completed = await request(app!.getHttpServer())
      .get(`${url}/${id}`)
      .expect(200);
    expect(completed.body).toMatchObject({
      isCompleted: true,
      completedAt: expect.any(String) as string,
    });

    await request(app!.getHttpServer())
      .patch(`${url}/${id}/completion`)
      .send({ isCompleted: false })
      .expect(200);
    const reopened = await request(app!.getHttpServer()).get(url).expect(200);
    expect(reopened.body).toMatchObject([
      { id, isCompleted: false, completedAt: null },
    ]);

    await request(app!.getHttpServer()).delete(`${url}/${id}`).expect(200);
    await request(app!.getHttpServer()).get(`${url}/${id}`).expect(404);
    const remaining = await request(app!.getHttpServer()).get(url).expect(200);
    expect(remaining.body).toEqual([]);
  });

  it('keeps todos scoped to their project and rejects invalid requests', async () => {
    const firstId = await createProject('First');
    const secondId = await createProject('Second');
    const firstUrl = `/api/projects/${firstId}/todos`;
    const secondUrl = `/api/projects/${secondId}/todos`;
    const created = await request(app!.getHttpServer())
      .post(firstUrl)
      .send({ title: 'Private to first project' })
      .expect(201);
    const { id } = created.body as { id: number };

    const secondList = await request(app!.getHttpServer())
      .get(secondUrl)
      .expect(200);
    expect(secondList.body).toEqual([]);
    await request(app!.getHttpServer()).get(`${secondUrl}/${id}`).expect(404);
    await request(app!.getHttpServer())
      .patch(`${secondUrl}/${id}/completion`)
      .send({ isCompleted: true })
      .expect(404);
    await request(app!.getHttpServer())
      .delete(`${secondUrl}/${id}`)
      .expect(404);
    await request(app!.getHttpServer())
      .post('/api/projects/99999/todos')
      .send({ title: 'Missing project' })
      .expect(404);
    await request(app!.getHttpServer())
      .post(firstUrl)
      .send({ title: '' })
      .expect(400);

    const firstList = await request(app!.getHttpServer())
      .get(firstUrl)
      .expect(200);
    expect(firstList.body).toMatchObject([{ id, isCompleted: false }]);
  });

  it('persists edits and rejects invalid updates without changing the todo', async () => {
    const projectId = await createProject('Project');
    const url = `/api/projects/${projectId}/todos`;
    const created = await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Original' })
      .expect(201);
    const { id } = created.body as { id: number };

    await request(app!.getHttpServer())
      .patch(`${url}/${id}`)
      .send({ title: 'Updated', description: 'Details', dueDate: '2027-01-15' })
      .expect(200);
    await request(app!.getHttpServer())
      .patch(`${url}/${id}`)
      .send({ dueDate: 'invalid' })
      .expect(400);
    await request(app!.getHttpServer())
      .patch(`${url}/${id}/completion`)
      .send({ isCompleted: 'yes' })
      .expect(400);
    const saved = await request(app!.getHttpServer())
      .get(`${url}/${id}`)
      .expect(200);
    expect(saved.body).toMatchObject({
      title: 'Updated',
      description: 'Details',
      dueDate: '2027-01-15T23:59:59.000Z',
      isCompleted: false,
    });
  });

  it('lists open todos before completed ones and removes them with their project', async () => {
    const projectId = await createProject('Project');
    const url = `/api/projects/${projectId}/todos`;
    const created = await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Completed' })
      .expect(201);
    const { id } = created.body as { id: number };
    await request(app!.getHttpServer())
      .patch(`${url}/${id}/completion`)
      .send({ isCompleted: true })
      .expect(200);
    await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Open' })
      .expect(201);
    const list = await request(app!.getHttpServer()).get(url).expect(200);
    expect(list.body).toMatchObject([
      { title: 'Open', isCompleted: false },
      { title: 'Completed', isCompleted: true },
    ]);

    await request(app!.getHttpServer())
      .delete(`/api/projects/${projectId}`)
      .expect(200);
    await request(app!.getHttpServer()).get(url).expect(404);
    expect(
      await app!.get(PrismaService).projectTodo.count({ where: { projectId } }),
    ).toBe(0);
  });

  it('creates an issue and imports assigned issues using the issue service', async () => {
    const projectId = await createProject('Project');
    const url = `/api/projects/${projectId}/todos`;
    const issueUrl = 'https://github.com/example/repo/issues/1';
    const remote: TRemoteIssue = {
      title: 'Remote todo',
      description: 'Remote details',
      url: 'https://github.com/example/repo/issues/2',
      isClosed: false,
      updatedAt: new Date(),
      closedAt: null,
      dueDate: null,
    };
    const cli: TIssueCli = {
      source: 'GitHub CLI',
      create: vi.fn().mockResolvedValue(issueUrl),
      listAssigned: vi
        .fn<TIssueCli['listAssigned']>()
        .mockRejectedValueOnce(new Error('CLI unavailable'))
        .mockResolvedValue([remote]),
      get: vi.fn(),
      update: vi.fn(),
    };
    vi.spyOn(app!.get(TodoIssuesService), 'findRepository').mockResolvedValue({
      cli,
      host: 'github.com',
      repository: 'example/repo',
    });
    const created = await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Local todo', description: 'Details' })
      .expect(201);
    const { id } = created.body as { id: number };
    const linked = await request(app!.getHttpServer())
      .post(`${url}/${id}/issue`)
      .expect(201);
    expect(linked.body).toMatchObject({ issueUrl });
    expect(cli.create).toHaveBeenCalledWith(
      { host: 'github.com', repository: 'example/repo' },
      { title: 'Local todo', description: 'Details', dueDate: null },
    );
    await request(app!.getHttpServer()).post(`${url}/sync-issues`).expect(502);
    expect(
      await app!.get(PrismaService).projectTodo.count({ where: { projectId } }),
    ).toBe(1);

    const synced = await request(app!.getHttpServer())
      .post(`${url}/sync-issues`)
      .expect(201);
    expect(synced.body).toMatchObject({ added: 1, updated: 0 });
    const list = await request(app!.getHttpServer()).get(url).expect(200);
    expect(list.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'Remote todo', issueUrl: remote.url }),
      ]),
    );
  });

  it('preserves a local edit when the issue update fails and retries it during sync', async () => {
    const { http, todo, url, update } = await linkIssue();
    update.mockRejectedValueOnce(new Error('Issue service is unavailable'));

    const edited = await http
      .patch(`${url}/${todo.id}`)
      .send({ title: 'Local edit' })
      .expect(200);
    expect(edited.body).toMatchObject({
      title: 'Local edit',
      issueSyncPending: true,
      issueWarning: expect.stringContaining('DevEye will try again') as string,
    });

    await http.post(`${url}/sync-issues`).expect(201, { added: 0, updated: 1 });
    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenLastCalledWith(
      { host: 'github.com', repository: 'example/repo', number: '1' },
      { title: 'Local edit' },
    );
    const saved = await http.get(`${url}/${todo.id}`).expect(200);
    expect(saved.body).toMatchObject({
      title: 'Local edit',
      issueSyncPending: false,
    });
  });

  it('retains a todo when closing its issue fails and never reimports it after a successful dismissal', async () => {
    const { http, prisma, todo, url, update } = await linkIssue();
    update.mockRejectedValueOnce(new Error('Issue service is unavailable'));

    await http
      .delete(`${url}/${todo.id}`)
      .query({ closeIssue: 'true' })
      .expect(502);
    await http.get(`${url}/${todo.id}`).expect(200);
    expect(await prisma.dismissedIssue.count()).toBe(0);

    await http
      .delete(`${url}/${todo.id}`)
      .query({ closeIssue: 'true' })
      .expect(200);
    expect(update).toHaveBeenLastCalledWith(
      { host: 'github.com', repository: 'example/repo', number: '1' },
      { isClosed: true },
    );
    await http.post(`${url}/sync-issues`).expect(201, { added: 0, updated: 0 });
    await http.get(url).expect(200, []);
    expect(
      await prisma.dismissedIssue.count({
        where: { projectId: todo.projectId, url: todo.issueUrl! },
      }),
    ).toBe(1);
  });

  it('sends only selected open todos from the project to an AI terminal', async () => {
    const projectId = await createProject('Project');
    const otherProjectId = await createProject('Other project');
    const url = `/api/projects/${projectId}/todos`;
    const open = await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Open task', description: 'Add details' })
      .expect(201);
    const done = await request(app!.getHttpServer())
      .post(url)
      .send({ title: 'Finished task' })
      .expect(201);
    const openId = (open.body as { id: number }).id;
    const doneId = (done.body as { id: number }).id;
    const other = await request(app!.getHttpServer())
      .post(`/api/projects/${otherProjectId}/todos`)
      .send({ title: 'Other project task' })
      .expect(201);
    const otherId = (other.body as { id: number }).id;
    await request(app!.getHttpServer())
      .patch(`${url}/${doneId}/completion`)
      .send({ isCompleted: true })
      .expect(200);
    const start = vi
      .spyOn(app!.get(AgentTerminalsService), 'startWithTask')
      .mockResolvedValue({
        id: 'test-session',
        projectId,
        projectName: 'Project',
        tool: 'claude-code',
        cwd: directory,
        startedAt: new Date().toISOString(),
        exitCode: null,
        isRunning: true,
        isBusy: false,
      });

    await request(app!.getHttpServer())
      .post(`${url}/give-to-ai`)
      .send({
        tool: 'claude-code',
        model: null,
        todoIds: [openId, doneId, otherId],
      })
      .expect(201);
    expect(start).toHaveBeenCalledOnce();
    const [sentProject, choice, task] = start.mock.calls[0];
    expect(sentProject).toBe(projectId);
    expect(choice).toEqual({ tool: 'claude-code', model: null });
    expect(task).toContain('Open task');
    expect(task).toContain('Add details');
    expect(task).not.toContain('Finished task');
    expect(task).not.toContain('Other project task');
    await request(app!.getHttpServer())
      .post(`${url}/give-to-ai`)
      .send({ tool: 'claude-code', model: null, todoIds: [doneId, otherId] })
      .expect(404);
    await request(app!.getHttpServer())
      .post(`${url}/give-to-ai`)
      .send({
        tool: 'claude-code',
        model: null,
        todoIds: Array<number>(101).fill(openId),
      })
      .expect(400);
    expect(start).toHaveBeenCalledOnce();
  });
});
