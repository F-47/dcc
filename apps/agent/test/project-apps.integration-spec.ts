import { mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import request from 'supertest';
import { ProjectsModule } from '../src/projects/projects.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

type TProjectBody = {
  id: number;
  metadata: { framework: string | null; buildTool: string | null };
  packages: {
    path: string;
    name: string | null;
    framework: string | null;
    buildTool: string | null;
  }[];
  appChoices: { path: string; isHidden: boolean }[];
};

const FILES = {
  'settings.gradle': "include 'common', 'users-service'",
  'build.gradle':
    "plugins { id 'org.springframework.boot' version '4.0.0' apply false }",
  'common/build.gradle': "plugins { id 'java-library' }",
  'users-service/build.gradle': "plugins { id 'org.springframework.boot' }",
  'users-service/src/App.java': '',
  'frontend/package.json': JSON.stringify({
    name: 'web',
    scripts: { dev: 'vite' },
    dependencies: { react: '^19.0.0' },
  }),
  'orders/main.py': '',
};

describe('Project apps (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let projectPath: string;
  let projectId: number;

  const http = () => request(testApp!.app.getHttpServer());
  const addApp = (folder: string) =>
    http().post(`/api/projects/${projectId}/apps`).send({ folder });
  const updateApp = (change: object) =>
    http().patch(`/api/projects/${projectId}/apps`).send(change);
  const pathsOf = (body: unknown) =>
    (body as TProjectBody).packages.map(({ path }) => path);

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [ProjectsModule] });
    projectPath = join(testApp.directory, 'shop');
    for (const [name, content] of Object.entries(FILES)) {
      const file = join(projectPath, name);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
    }

    const created = await http()
      .post('/api/projects')
      .send({ name: 'Shop', path: projectPath })
      .expect(201);
    projectId = (created.body as TProjectBody).id;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('finds the apps of a folder with their stack', async () => {
    const response = await http().get(`/api/projects/${projectId}`).expect(200);

    expect((response.body as TProjectBody).packages).toMatchObject([
      { path: 'common', framework: null, buildTool: 'Gradle' },
      { path: 'frontend', name: 'web', framework: 'React' },
      {
        path: 'users-service',
        framework: 'Spring Boot',
        buildTool: 'Gradle',
      },
    ]);
  });

  it('keeps added, renamed and hidden apps after a new scan', async () => {
    await addApp(join(projectPath, 'orders')).expect(201);
    await updateApp({ path: 'users-service', label: 'Users API' }).expect(200);
    await updateApp({ path: 'common', isHidden: true }).expect(200);

    const response = await http()
      .post(`/api/projects/${projectId}/scan`)
      .expect(201);

    expect(response.body).toMatchObject({
      packages: [
        { path: 'frontend', name: 'web' },
        { path: 'orders', language: 'Python' },
        { path: 'users-service', name: 'Users API' },
      ],
      appChoices: [
        { path: 'common', isHidden: true },
        { path: 'orders', isHidden: false },
        { path: 'users-service', isHidden: false },
      ],
    });
  });

  it('shows a hidden app again and goes back to the detected name', async () => {
    await updateApp({
      path: 'frontend',
      label: 'Shop site',
      isHidden: true,
    }).expect(200);

    const response = await updateApp({
      path: 'frontend',
      label: '',
      isHidden: false,
    }).expect(200);

    expect((response.body as TProjectBody).packages).toContainEqual(
      expect.objectContaining({ path: 'frontend', name: 'web' }),
    );
  });

  it('uses the new name for scripts and leaves out those of hidden apps', async () => {
    const readScripts = () =>
      http().get(`/api/projects/${projectId}/scripts`).expect(200);

    await updateApp({ path: 'frontend', label: 'Shop site' }).expect(200);
    expect((await readScripts()).body).toMatchObject({
      workspaces: [{ name: 'Shop site', path: 'frontend' }],
    });

    await updateApp({ path: 'frontend', isHidden: true }).expect(200);
    expect((await readScripts()).body).toEqual({ workspaces: [] });
  });

  it('refuses the project folder itself and folders outside it', async () => {
    const outside = join(testApp!.directory, 'outside');
    await mkdir(outside);
    await symlink(outside, join(projectPath, 'link'), 'junction');

    for (const folder of [projectPath, outside, join(projectPath, 'link')]) {
      const response = await addApp(folder).expect(400);
      expect(response.body).toMatchObject({
        message: 'Choose a folder inside this project',
      });
    }
    await addApp(join(projectPath, 'missing')).expect(404);
    await updateApp({ path: 'unknown', isHidden: true }).expect(404);
    await updateApp({ path: 'common', label: 'x'.repeat(61) }).expect(400);

    const response = await http().get(`/api/projects/${projectId}`).expect(200);
    expect((response.body as TProjectBody).appChoices).toEqual([]);
  });

  it('leaves out an added folder while it is gone', async () => {
    const folder = join(projectPath, 'orders');
    const scan = () =>
      http().post(`/api/projects/${projectId}/scan`).expect(201);
    await addApp(folder).expect(201);

    await rm(folder, { recursive: true });
    expect(pathsOf((await scan()).body)).not.toContain('orders');

    await mkdir(folder);
    expect(pathsOf((await scan()).body)).toContain('orders');
  });
});
