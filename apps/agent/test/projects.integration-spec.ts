import { type INestApplication } from '@nestjs/common';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { ProjectsModule } from '../src/projects/projects.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Projects (integration)', () => {
  let app: INestApplication<App> | undefined;
  let directory: string;

  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [ProjectsModule] });
    app = testApp.app;
    directory = testApp.directory;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
    app = undefined;
  });

  it('creates a project and retrieves it from the database', async () => {
    const projectPath = join(directory, 'my-project');
    await mkdir(projectPath);

    const created = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'My project', path: projectPath })
      .expect(201);

    const project = created.body as { id: number; name: string; path: string };
    expect(project.id).toEqual(expect.any(Number));

    const retrieved = await request(app!.getHttpServer())
      .get(`/api/projects/${project.id}`)
      .expect(200);

    expect(retrieved.body).toMatchObject({
      id: project.id,
      name: 'My project',
      path: projectPath,
    });
  });

  it('rejects a missing project folder without saving a project', async () => {
    const missingPath = join(directory, 'missing-project');

    const response = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Missing project', path: missingPath })
      .expect(400);

    expect(response.body).toMatchObject({
      message: 'Project directory does not exist or cannot be accessed',
    });

    const projects = await request(app!.getHttpServer())
      .get('/api/projects')
      .expect(200);

    expect(projects.body).toMatchObject({
      items: [],
      pagination: { total: 0 },
    });
  });

  it('rejects duplicate names and paths without changing the existing project', async () => {
    const firstPath = join(directory, 'first');
    const secondPath = join(directory, 'second');
    await mkdir(firstPath);
    await mkdir(secondPath);

    await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'First', path: firstPath })
      .expect(201);
    await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'First', path: secondPath })
      .expect(409);
    await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Second', path: firstPath })
      .expect(409);

    const response = await request(app!.getHttpServer())
      .get('/api/projects')
      .expect(200);
    expect(response.body).toMatchObject({
      items: [{ name: 'First', path: firstPath }],
      pagination: { total: 1 },
    });
  });

  it('updates a project, rejects an invalid move, and deletes only its record', async () => {
    const projectPath = join(directory, 'project');
    await mkdir(projectPath);
    const created = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Before', path: projectPath, group: 'Work' })
      .expect(201);
    const { id } = created.body as { id: number };

    await request(app!.getHttpServer())
      .patch(`/api/projects/${id}`)
      .send({ name: 'After', group: '' })
      .expect(200);
    await request(app!.getHttpServer())
      .patch(`/api/projects/${id}`)
      .send({ path: join(directory, 'missing') })
      .expect(400);
    const updated = await request(app!.getHttpServer())
      .get(`/api/projects/${id}`)
      .expect(200);
    expect(updated.body).toMatchObject({
      name: 'After',
      group: null,
      path: projectPath,
    });

    await request(app!.getHttpServer())
      .delete(`/api/projects/${id}`)
      .expect(200);
    await request(app!.getHttpServer()).get(`/api/projects/${id}`).expect(404);
    expect((await stat(projectPath)).isDirectory()).toBe(true);
  });

  it('rescans metadata and keeps the last result when the folder disappears', async () => {
    const projectPath = join(directory, 'project');
    await mkdir(projectPath);
    await writeFile(
      join(projectPath, 'package.json'),
      JSON.stringify({ packageManager: 'npm@10.0.0' }),
    );
    const created = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: projectPath })
      .expect(201);
    const { id } = created.body as { id: number };
    expect(created.body).toMatchObject({ metadata: { packageManager: 'npm' } });

    await writeFile(
      join(projectPath, 'package.json'),
      JSON.stringify({ packageManager: 'pnpm@10.0.0' }),
    );
    const scanned = await request(app!.getHttpServer())
      .post(`/api/projects/${id}/scan`)
      .expect(201);
    expect(scanned.body).toMatchObject({
      metadata: { packageManager: 'pnpm' },
    });

    await rm(projectPath, { recursive: true });
    await request(app!.getHttpServer())
      .post(`/api/projects/${id}/scan`)
      .expect(400);
    const saved = await request(app!.getHttpServer())
      .get(`/api/projects/${id}`)
      .expect(200);
    expect(saved.body).toMatchObject({ metadata: { packageManager: 'pnpm' } });
  });

  it('flags a project whose folder is gone until it is moved to a new one', async () => {
    const original = join(directory, 'moved-away');
    const destination = join(directory, 'new-home');
    await mkdir(original);
    const created = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: original })
      .expect(201);
    const { id } = created.body as { id: number };
    expect(created.body).toMatchObject({ folderMissing: false });

    await rm(original, { recursive: true });
    const detail = await request(app!.getHttpServer())
      .get(`/api/projects/${id}`)
      .expect(200);
    expect(detail.body).toMatchObject({ folderMissing: true });
    await request(app!.getHttpServer())
      .post(`/api/projects/${id}/open-folder`)
      .expect(404);
    const list = await request(app!.getHttpServer())
      .get('/api/projects')
      .expect(200);
    expect(list.body).toMatchObject({ items: [{ id, folderMissing: true }] });

    await mkdir(destination);
    const moved = await request(app!.getHttpServer())
      .patch(`/api/projects/${id}`)
      .send({ path: destination })
      .expect(200);
    expect(moved.body).toMatchObject({
      path: destination,
      folderMissing: false,
    });
  });

  it('moves a project to a valid folder and scans its new metadata', async () => {
    const original = join(directory, 'original');
    const destination = join(directory, 'destination');
    await mkdir(original);
    await mkdir(destination);
    await writeFile(
      join(original, 'package.json'),
      JSON.stringify({ packageManager: 'npm@10.0.0' }),
    );
    await writeFile(
      join(destination, 'package.json'),
      JSON.stringify({ packageManager: 'pnpm@10.0.0' }),
    );
    const created = await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: original })
      .expect(201);
    const { id } = created.body as { id: number };

    await request(app!.getHttpServer())
      .patch(`/api/projects/${id}`)
      .send({ path: destination })
      .expect(200);
    const saved = await request(app!.getHttpServer())
      .get(`/api/projects/${id}`)
      .expect(200);
    expect(saved.body).toMatchObject({
      path: destination,
      metadata: { packageManager: 'pnpm' },
    });
    expect((await stat(original)).isDirectory()).toBe(true);
  });

  it('rejects invalid project requests and returns 404 for a missing project', async () => {
    await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: '', path: directory })
      .expect(400);
    await request(app!.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: 'relative/path' })
      .expect(400);
    await request(app!.getHttpServer()).get('/api/projects/999').expect(404);
    await request(app!.getHttpServer())
      .patch('/api/projects/999')
      .send({ name: 'Missing' })
      .expect(404);
    await request(app!.getHttpServer()).delete('/api/projects/999').expect(404);
    const projects = await request(app!.getHttpServer())
      .get('/api/projects')
      .expect(200);
    expect(projects.body).toMatchObject({
      items: [],
      pagination: { total: 0 },
    });
  });

  it('filters projects by group and search and paginates results', async () => {
    for (const [name, group] of [
      ['Alpha', 'Work'],
      ['Beta', 'Work'],
      ['Gamma', 'Personal'],
    ]) {
      const projectPath = join(directory, name);
      await mkdir(projectPath);
      await request(app!.getHttpServer())
        .post('/api/projects')
        .send({ name, path: projectPath, group })
        .expect(201);
    }

    const groups = await request(app!.getHttpServer())
      .get('/api/projects/groups')
      .expect(200);
    expect(groups.body).toEqual([
      { name: 'Personal', count: 1 },
      { name: 'Work', count: 2 },
    ]);

    const firstPage = await request(app!.getHttpServer())
      .get('/api/projects')
      .query({ group: 'Work', limit: 1, offset: 0 })
      .expect(200);
    expect(firstPage.body).toMatchObject({
      items: [{ name: 'Beta' }],
      pagination: { total: 2, hasMore: true },
    });
    const secondPage = await request(app!.getHttpServer())
      .get('/api/projects')
      .query({ group: 'Work', limit: 1, offset: 1 })
      .expect(200);
    expect(secondPage.body).toMatchObject({
      items: [{ name: 'Alpha' }],
      pagination: { total: 2, hasMore: false },
    });
    const search = await request(app!.getHttpServer())
      .get('/api/projects')
      .query({ search: 'Gamma' })
      .expect(200);
    expect(search.body).toMatchObject({
      items: [{ name: 'Gamma' }],
      pagination: { total: 1 },
    });
  });

  it('accepts the maximum page size and reports invalid paging fields', async () => {
    const http = request(app!.getHttpServer());

    const maximum = await http
      .get('/api/projects')
      .query({ limit: 100 })
      .expect(200);
    expect(maximum.body).toMatchObject({
      pagination: { limit: 100, offset: 0 },
    });

    const invalid = await http
      .get('/api/projects')
      .query({ limit: 101, offset: -1 })
      .expect(400);
    expect(invalid.body).toMatchObject({ data: null });
    const { message } = invalid.body as { message: string[] };
    expect(message).toEqual([
      expect.stringMatching(/^limit: /),
      expect.stringMatching(/^offset: /),
    ]);
  });
});
