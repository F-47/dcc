import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { EnvFilesModule } from '../src/env-files/env-files.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Project .env files (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let projectId: number;
  let projectPath: string;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [EnvFilesModule] });
    projectPath = join(testApp.directory, 'project');
    await mkdir(join(projectPath, 'apps', 'api'), { recursive: true });
    await writeFile(
      join(projectPath, 'package.json'),
      JSON.stringify({ name: 'shop', workspaces: ['apps/*'] }),
    );
    await writeFile(
      join(projectPath, 'apps', 'api', 'package.json'),
      JSON.stringify({ name: 'api' }),
    );
    await writeFile(
      join(projectPath, '.env'),
      '# Local settings\nDB_URL=postgres://secret\nEMPTY=\n',
    );
    await writeFile(
      join(projectPath, '.env.example'),
      'DB_URL=\nEMPTY=\nAPI_KEY=\n',
    );
    await writeFile(
      join(projectPath, 'apps', 'api', '.env.local'),
      'PORT=4000\n',
    );
    await writeFile(join(testApp.directory, '.env'), 'OUTSIDE=secret\n');
    const created = await request(testApp.app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Shop', path: projectPath })
      .expect(201);
    projectId = (created.body as { id: number }).id;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('lists the keys of each .env file without their values and the keys the example adds', async () => {
    const listed = await request(testApp!.app.getHttpServer())
      .get(`/api/projects/${projectId}/env-files`)
      .expect(200);

    expect(listed.body).toEqual([
      {
        path: '.env',
        examplePath: '.env.example',
        keys: [
          { key: 'DB_URL', isEmpty: false },
          { key: 'EMPTY', isEmpty: true },
        ],
        missingKeys: ['API_KEY'],
      },
      {
        path: 'apps/api/.env.local',
        examplePath: null,
        keys: [{ key: 'PORT', isEmpty: false }],
        missingKeys: [],
      },
    ]);
    expect(JSON.stringify(listed.body)).not.toContain('postgres://secret');
  });

  it('reveals one value and refuses files that are not .env files or lie outside the project', async () => {
    const valueUrl = `/api/projects/${projectId}/env-files/value`;
    const revealed = await request(testApp!.app.getHttpServer())
      .get(valueUrl)
      .query({ path: '.env', key: 'DB_URL' })
      .expect(200);
    expect(revealed.body).toEqual({ value: 'postgres://secret' });
    expect(revealed.headers['cache-control']).toBe('no-store');

    const whole = await request(testApp!.app.getHttpServer())
      .get(`/api/projects/${projectId}/env-files/content`)
      .query({ path: '.env' })
      .expect(200);
    expect(whole.body).toEqual({
      text: '# Local settings\nDB_URL=postgres://secret\nEMPTY=\n',
    });
    expect(whole.headers['cache-control']).toBe('no-store');
    await request(testApp!.app.getHttpServer())
      .get(`/api/projects/${projectId}/env-files/content`)
      .query({ path: 'package.json' })
      .expect(400);

    await request(testApp!.app.getHttpServer())
      .get(valueUrl)
      .query({ path: '.env', key: 'API_KEY' })
      .expect(404);
    await request(testApp!.app.getHttpServer())
      .get(valueUrl)
      .query({ path: 'package.json', key: 'name' })
      .expect(400);
    await request(testApp!.app.getHttpServer())
      .get(valueUrl)
      .query({ path: '../.env', key: 'OUTSIDE' })
      .expect(400);
  });

  it('edits a value and adds a missing key while keeping the rest of the file', async () => {
    const valueUrl = `/api/projects/${projectId}/env-files/value`;
    await request(testApp!.app.getHttpServer())
      .put(valueUrl)
      .send({ path: '.env', key: 'DB_URL', value: 'postgres://new' })
      .expect(200);
    const added = await request(testApp!.app.getHttpServer())
      .put(valueUrl)
      .send({ path: '.env', key: 'API_KEY', value: 'has spaces' })
      .expect(200);

    expect(added.body).toMatchObject({ path: '.env', missingKeys: [] });
    expect(await readFile(join(projectPath, '.env'), 'utf8')).toBe(
      "# Local settings\nDB_URL=postgres://new\nEMPTY=\nAPI_KEY='has spaces'\n",
    );
    await request(testApp!.app.getHttpServer())
      .put(valueUrl)
      .send({ path: '.env', key: '1BAD', value: 'x' })
      .expect(400);
  });
});
