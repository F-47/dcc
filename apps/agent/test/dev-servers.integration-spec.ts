import {
  AGENT_SOCKET_PATH,
  DEV_SERVER_LOG_EVENTS,
  type TDevServerLogsAppended,
  type TSubscribeDevServerLogsReply,
} from '@deveye/shared';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { DevServersModule } from '../src/dev-servers/dev-servers.module.js';
import { DevServersService } from '../src/dev-servers/dev-servers.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Dev server logs (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let socket: Socket | undefined;
  let serverId: string | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [DevServersModule] });
    await testApp.app.listen(0, '127.0.0.1');
    const token = 'integration-test-token';
    await testApp.app.get(PrismaService).agentSession.create({
      data: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const { port } = (
      testApp.app.getHttpServer() as Server
    ).address() as AddressInfo;
    socket = io(`http://127.0.0.1:${port}`, {
      path: AGENT_SOCKET_PATH,
      transports: ['websocket'],
      auth: { token },
      reconnection: false,
    });
    await new Promise<void>((resolve, reject) => {
      socket!.once('connect', resolve);
      socket!.once('connect_error', reject);
    });
  });

  afterEach(async () => {
    socket?.disconnect();
    socket = undefined;
    try {
      if (testApp && serverId) {
        await testApp.app.get(DevServersService).stop(serverId);
        await vi.waitFor(
          () => {
            const server = testApp!.app
              .get(DevServersService)
              .findAll()
              .find((item) => item.id === serverId);
            expect(server?.status).toMatch(/^(STOPPED|CRASHED)$/);
          },
          { timeout: 20000 },
        );
      }
    } finally {
      serverId = undefined;
      await testApp?.close();
      testApp = undefined;
    }
  }, 30000);

  it('streams process output, replays it to a later subscriber, and stops the process', async () => {
    const { app, directory } = testApp!;
    const path = join(directory, 'project');
    await mkdir(path);
    await writeFile(
      join(path, 'server.cjs'),
      "const fs = require('node:fs'); const timer = setInterval(() => { if (fs.existsSync('go')) { clearInterval(timer); console.log('integration log ready'); } }, 50); setTimeout(() => process.exit(0), 15000);",
    );
    const project = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path })
      .expect(201);
    const { id: projectId } = project.body as { id: number };
    const started = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/dev-servers`)
      .send({ workspacePath: '.', command: 'node server.cjs' })
      .expect(201);
    serverId = (started.body as { id: string }).id;

    const reply = (await socket!
      .timeout(5000)
      .emitWithAck(DEV_SERVER_LOG_EVENTS.subscribe, {
        serverId,
      })) as TSubscribeDevServerLogsReply;
    expect(reply.ok).toBe(true);
    const liveLog = new Promise<TDevServerLogsAppended>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Timed out waiting for process output')),
        5000,
      );
      socket!.once(
        DEV_SERVER_LOG_EVENTS.append,
        (event: TDevServerLogsAppended) => {
          clearTimeout(timer);
          resolve(event);
        },
      );
    });
    await writeFile(join(path, 'go'), '');
    const event = await liveLog;
    expect(event).toMatchObject({
      serverId,
      logs: [{ stream: 'stdout', text: 'integration log ready' }],
    });

    socket!.disconnect();
    const reconnected = new Promise<void>((resolve, reject) => {
      socket!.once('connect', resolve);
      socket!.once('connect_error', reject);
    });
    socket!.connect();
    await reconnected;
    const replay = (await socket!
      .timeout(5000)
      .emitWithAck(DEV_SERVER_LOG_EVENTS.subscribe, {
        serverId,
      })) as TSubscribeDevServerLogsReply;
    expect(replay).toMatchObject({
      ok: true,
      logs: [{ text: 'integration log ready' }],
    });
    const stopped = await request(app.getHttpServer())
      .post(`/api/dev-servers/${serverId}/stop`)
      .expect(201);
    expect(stopped.body).toMatchObject({ id: serverId });
    await vi.waitFor(
      () => {
        const server = app
          .get(DevServersService)
          .findAll()
          .find((item) => item.id === serverId);
        expect(server?.status).toBe('STOPPED');
      },
      { timeout: 5000 },
    );

    const restarted = await request(app.getHttpServer())
      .post(`/api/dev-servers/${serverId}/restart`)
      .expect(201);
    expect(restarted.body).toMatchObject({ id: serverId });
    await vi.waitFor(
      () => {
        const server = app.get(DevServersService).findOne(serverId!);
        expect(server.status).toBe('RUNNING');
        expect(server.pid).toBeTruthy();
        const messages = app
          .get(DevServersService)
          .getLogs(serverId!)
          .filter((log) => log.text === 'integration log ready');
        expect(messages).toHaveLength(2);
      },
      { timeout: 5000 },
    );
    await request(app.getHttpServer())
      .post(`/api/dev-servers/${serverId}/stop`)
      .expect(201);
    await vi.waitFor(
      () =>
        expect(app.get(DevServersService).findOne(serverId!).status).toBe(
          'STOPPED',
        ),
      { timeout: 5000 },
    );
  }, 20_000);

  it('reports an unexpected process exit and keeps its output available', async () => {
    const { app, directory } = testApp!;
    const path = join(directory, 'crash-project');
    await mkdir(path);
    await writeFile(
      join(path, 'crash.cjs'),
      "console.error('intentional failure'); process.exitCode = 7;",
    );
    const project = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Crash project', path })
      .expect(201);
    const { id: projectId } = project.body as { id: number };
    const started = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/dev-servers`)
      .send({ workspacePath: '.', command: 'node crash.cjs' })
      .expect(201);
    serverId = (started.body as { id: string }).id;

    await vi.waitFor(
      () => {
        const server = app
          .get(DevServersService)
          .findAll()
          .find((item) => item.id === serverId);
        expect(server).toMatchObject({ status: 'CRASHED', exitCode: 7 });
      },
      { timeout: 10000 },
    );
    const replay = (await socket!
      .timeout(5000)
      .emitWithAck(DEV_SERVER_LOG_EVENTS.subscribe, {
        serverId,
      })) as TSubscribeDevServerLogsReply;
    expect(replay).toMatchObject({
      ok: true,
      logs: [{ stream: 'stderr', text: 'intentional failure' }],
    });
  }, 20_000);
});
