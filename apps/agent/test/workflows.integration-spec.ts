import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { AgentTerminalsService } from '../src/agent-terminals/agent-terminals.service.js';
import { DevServersService } from '../src/dev-servers/dev-servers.service.js';
import { WorkflowsModule } from '../src/workflows/workflows.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Workflows (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let projectId: number;
  let projectPath: string;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [WorkflowsModule] });
    projectPath = join(testApp.directory, 'project');
    await mkdir(projectPath);
    const project = await request(testApp.app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: projectPath })
      .expect(201);
    projectId = (project.body as { id: number }).id;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  function step(command: string) {
    return { projectId, workspacePath: '.', command, runIn: 'BACKGROUND' };
  }

  it('saves, reorders, and deletes workflow steps', async () => {
    const { app } = testApp!;
    const first = step('node first.cjs');
    const second = step('node second.cjs');
    const created = await request(app.getHttpServer())
      .post('/api/workflows')
      .send({ name: 'Build', mode: 'SEQUENTIAL', steps: [first, second] })
      .expect(201);
    const workflow = created.body as { id: number; steps: { id: number }[] };
    const [firstId, secondId] = workflow.steps.map((item) => item.id);

    await request(app.getHttpServer())
      .put(`/api/workflows/${workflow.id}`)
      .send({ name: 'Build updated', mode: 'PARALLEL', steps: [second, first] })
      .expect(200);
    const saved = await request(app.getHttpServer())
      .get(`/api/workflows/${workflow.id}`)
      .expect(200);
    expect(saved.body).toMatchObject({
      name: 'Build updated',
      mode: 'PARALLEL',
      steps: [
        { id: secondId, command: second.command },
        { id: firstId, command: first.command },
      ],
    });
    await request(app.getHttpServer())
      .delete(`/api/workflows/${workflow.id}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/workflows/${workflow.id}`)
      .expect(404);
  });

  it('rejects invalid steps without creating a workflow', async () => {
    const { app } = testApp!;
    await request(app.getHttpServer())
      .post('/api/workflows')
      .send({
        name: 'Missing project',
        mode: 'SEQUENTIAL',
        steps: [{ ...step('node file.cjs'), projectId: 99999 }],
      })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/workflows')
      .send({ name: 'Empty', mode: 'SEQUENTIAL', steps: [] })
      .expect(400);
    const list = await request(app.getHttpServer())
      .get('/api/workflows')
      .expect(200);
    expect(list.body).toEqual([]);
  });

  it('runs sequential steps in order and skips later steps after a failure', async () => {
    const { app } = testApp!;
    await writeFile(
      join(projectPath, 'first.cjs'),
      "require('node:fs').appendFileSync('order.txt', 'first\\n')",
    );
    await writeFile(
      join(projectPath, 'second.cjs'),
      "require('node:fs').appendFileSync('order.txt', 'second\\n')",
    );
    await writeFile(join(projectPath, 'fail.cjs'), 'process.exitCode = 7');

    const created = await request(app.getHttpServer())
      .post('/api/workflows')
      .send({
        name: 'Ordered',
        mode: 'SEQUENTIAL',
        steps: [step('node first.cjs'), step('node second.cjs')],
      })
      .expect(201);
    const { id } = created.body as { id: number };
    await request(app.getHttpServer())
      .post(`/api/workflows/${id}/run`)
      .expect(201);
    await vi.waitFor(
      async () => {
        const result = await request(app.getHttpServer())
          .get(`/api/workflows/${id}`)
          .expect(200);
        expect(result.body).toMatchObject({
          run: {
            status: 'DONE',
            steps: [{ status: 'READY' }, { status: 'READY' }],
          },
        });
      },
      { timeout: 15000, interval: 200 },
    );
    expect(await readFile(join(projectPath, 'order.txt'), 'utf8')).toBe(
      'first\nsecond\n',
    );

    const failed = await request(app.getHttpServer())
      .post('/api/workflows')
      .send({
        name: 'Failing',
        mode: 'SEQUENTIAL',
        steps: [step('node fail.cjs'), step('node second.cjs')],
      })
      .expect(201);
    const failedId = (failed.body as { id: number }).id;
    await request(app.getHttpServer())
      .post(`/api/workflows/${failedId}/run`)
      .expect(201);
    await vi.waitFor(
      async () => {
        const result = await request(app.getHttpServer())
          .get(`/api/workflows/${failedId}`)
          .expect(200);
        expect(result.body).toMatchObject({
          run: {
            status: 'FAILED',
            steps: [{ status: 'FAILED' }, { status: 'SKIPPED' }],
          },
        });
      },
      { timeout: 15000, interval: 200 },
    );
    expect(await readFile(join(projectPath, 'order.txt'), 'utf8')).toBe(
      'first\nsecond\n',
    );
  }, 30000);

  it('opens a terminal step with its project folder and command', async () => {
    const { app } = testApp!;
    const runCommand = vi
      .spyOn(app.get(AgentTerminalsService), 'runCommand')
      .mockResolvedValue(undefined as never);
    const created = await request(app.getHttpServer())
      .post('/api/workflows')
      .send({
        name: 'Terminal',
        mode: 'SEQUENTIAL',
        steps: [{ ...step('echo hello'), runIn: 'TERMINAL' }],
      })
      .expect(201);
    const { id } = created.body as { id: number };
    await request(app.getHttpServer())
      .post(`/api/workflows/${id}/run`)
      .expect(201);
    await vi.waitFor(async () => {
      const result = await request(app.getHttpServer())
        .get(`/api/workflows/${id}`)
        .expect(200);
      expect(result.body).toMatchObject({
        run: { status: 'DONE', steps: [{ status: 'OPENED' }] },
      });
    });
    expect(runCommand).toHaveBeenCalledWith('echo hello', projectPath, {
      projectId,
      projectName: 'Project',
    });
  });

  it('runs parallel steps concurrently', async () => {
    const { app } = testApp!;
    const script = (own: string, other: string) =>
      `const fs = require('node:fs'); fs.writeFileSync('${own}', 'started'); const timer = setInterval(() => { if (fs.existsSync('${other}')) { clearInterval(timer); process.exit(0); } }, 25); setTimeout(() => process.exit(1), 5000);`;
    await writeFile(
      join(projectPath, 'first.cjs'),
      script('first.ready', 'second.ready'),
    );
    await writeFile(
      join(projectPath, 'second.cjs'),
      script('second.ready', 'first.ready'),
    );
    const created = await request(app.getHttpServer())
      .post('/api/workflows')
      .send({
        name: 'Parallel',
        mode: 'PARALLEL',
        steps: [step('node first.cjs'), step('node second.cjs')],
      })
      .expect(201);
    const { id } = created.body as { id: number };
    await request(app.getHttpServer())
      .post(`/api/workflows/${id}/run`)
      .expect(201);
    await vi.waitFor(
      async () => {
        const result = await request(app.getHttpServer())
          .get(`/api/workflows/${id}`)
          .expect(200);
        expect(result.body).toMatchObject({
          run: {
            status: 'DONE',
            steps: [{ status: 'READY' }, { status: 'READY' }],
          },
        });
      },
      { timeout: 12000, interval: 200 },
    );
    expect(await readFile(join(projectPath, 'first.ready'), 'utf8')).toBe(
      'started',
    );
    expect(await readFile(join(projectPath, 'second.ready'), 'utf8')).toBe(
      'started',
    );
  }, 20000);

  it('stops a running workflow and does not start the next step', async () => {
    const { app } = testApp!;
    await writeFile(
      join(projectPath, 'waiting.cjs'),
      'setTimeout(() => process.exit(0), 15000)',
    );
    await writeFile(
      join(projectPath, 'later.cjs'),
      "require('node:fs').writeFileSync('later.txt', 'ran')",
    );
    const created = await request(app.getHttpServer())
      .post('/api/workflows')
      .send({
        name: 'Stop',
        mode: 'SEQUENTIAL',
        steps: [step('node waiting.cjs'), step('node later.cjs')],
      })
      .expect(201);
    const { id } = created.body as { id: number };
    await request(app.getHttpServer())
      .post(`/api/workflows/${id}/run`)
      .expect(201);
    let serverId = '';
    await vi.waitFor(
      async () => {
        const result = await request(app.getHttpServer())
          .get(`/api/workflows/${id}`)
          .expect(200);
        const run = result.body as {
          run: { steps: { serverId: string | null }[] };
        };
        expect(run.run.steps[0].serverId).toBeTruthy();
        serverId = run.run.steps[0].serverId!;
      },
      { timeout: 5000 },
    );
    await request(app.getHttpServer())
      .post(`/api/workflows/${id}/stop`)
      .expect(201);
    const stopped = await request(app.getHttpServer())
      .get(`/api/workflows/${id}`)
      .expect(200);
    expect(stopped.body).toMatchObject({
      run: {
        status: 'STOPPED',
        steps: [{ status: 'STOPPED' }, { serverId: null }],
      },
    });
    await vi.waitFor(
      () =>
        expect(app.get(DevServersService).findOne(serverId).status).toBe(
          'STOPPED',
        ),
      { timeout: 5000 },
    );
    await expect(
      readFile(join(projectPath, 'later.txt')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  }, 25000);
});
