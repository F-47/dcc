import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { BookmarksModule } from '../src/bookmarks/bookmarks.module.js';
import { FilesModule } from '../src/files/files.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Project files and bookmarks (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let projectId: number;
  let projectPath: string;

  beforeEach(async () => {
    testApp = await createIntegrationApp({
      imports: [FilesModule, BookmarksModule],
    });
    projectPath = join(testApp.directory, 'project');
    await mkdir(projectPath);
    await mkdir(join(projectPath, 'src'));
    await writeFile(
      join(projectPath, 'src', 'notes.txt'),
      'First line\nSecond line\n',
    );
    await writeFile(join(testApp.directory, 'outside.txt'), 'outside secret');
    const created = await request(testApp.app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: projectPath })
      .expect(201);
    projectId = (created.body as { id: number }).id;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('reads a project file and rejects paths outside the project', async () => {
    const { app, directory } = testApp!;
    const filesUrl = `/api/projects/${projectId}/files/content`;
    const file = await request(app.getHttpServer())
      .get(filesUrl)
      .query({ path: 'src/notes.txt' })
      .expect(200);
    expect(file.body).toMatchObject({
      kind: 'text',
      path: 'src/notes.txt',
      text: 'First line\nSecond line\n',
    });

    for (const path of ['../outside.txt', join(directory, 'outside.txt')]) {
      await request(app.getHttpServer())
        .get(filesUrl)
        .query({ path })
        .expect(400);
      await request(app.getHttpServer())
        .post(`/api/projects/${projectId}/bookmarks`)
        .send({ path })
        .expect(400);
      await request(app.getHttpServer())
        .post(`/api/projects/${projectId}/files/open-folder`)
        .send({ path })
        .expect(400);
    }
    await request(app.getHttpServer())
      .get(filesUrl)
      .query({ path: 'missing.txt' })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/files/open-folder`)
      .send({ path: 'missing.txt' })
      .expect(404);
    const bookmarks = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/bookmarks`)
      .expect(200);
    expect(bookmarks.body).toEqual([]);
  });

  it('creates, updates, and deletes a bookmark without creating duplicates', async () => {
    const { app } = testApp!;
    const url = `/api/projects/${projectId}/bookmarks`;
    const first = await request(app.getHttpServer())
      .post(url)
      .send({
        path: 'src/notes.txt',
        startLine: 1,
        endLine: 2,
        note: 'First note',
      })
      .expect(201);
    const { id } = first.body as { id: number };
    const duplicate = await request(app.getHttpServer())
      .post(url)
      .send({
        path: 'src/notes.txt',
        startLine: 1,
        endLine: 2,
        note: 'Revised note',
      })
      .expect(201);
    expect(duplicate.body).toMatchObject({
      id,
      note: 'Revised note',
      isMissing: false,
    });

    await request(app.getHttpServer())
      .patch(`${url}/${id}`)
      .send({ note: 'Final note' })
      .expect(200);
    const list = await request(app.getHttpServer()).get(url).expect(200);
    expect(list.body).toMatchObject([
      {
        id,
        path: 'src/notes.txt',
        startLine: 1,
        endLine: 2,
        note: 'Final note',
      },
    ]);
    await request(app.getHttpServer()).delete(`${url}/${id}`).expect(200);
    const empty = await request(app.getHttpServer()).get(url).expect(200);
    expect(empty.body).toEqual([]);
  });

  it('shows missing files and removes bookmarks when their project is deleted', async () => {
    const { app } = testApp!;
    const url = `/api/projects/${projectId}/bookmarks`;
    const bookmark = await request(app.getHttpServer())
      .post(url)
      .send({ path: 'src/notes.txt' })
      .expect(201);
    const { id } = bookmark.body as { id: number };
    await rm(join(projectPath, 'src', 'notes.txt'));
    const missing = await request(app.getHttpServer()).get(url).expect(200);
    expect(missing.body).toMatchObject([{ id, isMissing: true }]);

    await request(app.getHttpServer())
      .delete(`/api/projects/${projectId}`)
      .expect(200);
    await request(app.getHttpServer()).get(url).expect(404);
    expect(
      await app.get(PrismaService).bookmark.count({ where: { projectId } }),
    ).toBe(0);
    const recent = await request(app.getHttpServer())
      .get('/api/bookmarks')
      .expect(200);
    expect(recent.body).toMatchObject({ items: [], total: 0 });
  });
});
