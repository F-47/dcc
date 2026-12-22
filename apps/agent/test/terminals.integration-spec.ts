import {
  AGENT_SOCKET_PATH,
  TERMINAL_EVENTS,
  type TTerminalSession,
} from '@dcc/shared';
import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import type { Server as HttpServer } from 'node:http';
import {
  createConnection,
  createServer,
  type AddressInfo,
  type Server as NetServer,
  type Socket as NetSocket,
} from 'node:net';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AgentTerminalsModule } from '../src/agent-terminals/agent-terminals.module.js';
import { TerminalAlertsService } from '../src/agent-terminals/alerts/terminal-alerts.service.js';
import {
  onMessage,
  sendMessage,
  type TPtyHostRequest,
} from '../src/agent-terminals/pty-host/protocol.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

const host = vi.hoisted(() => ({
  connect: null as
    | null
    | (() => Promise<{ socket: import('node:net').Socket; token: string }>),
}));
vi.mock('../src/agent-terminals/pty-host/connection.js', () => ({
  connectPtyHost: () => host.connect!(),
}));
vi.mock(
  '../src/ai-tools/installed/installed-ai-tools.js',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../src/ai-tools/installed/installed-ai-tools.js')
    >()),
    findCommand: () => Promise.resolve(process.execPath),
  }),
);

describe('Terminal sessions (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let ptyHost: NetServer;
  let hostSocket: NetSocket | undefined;
  let socket: Socket | undefined;
  let session: TTerminalSession | undefined;
  let output: string;

  beforeEach(async () => {
    output = '';
    session = undefined;
    ptyHost = createServer((client) => {
      hostSocket = client;
      onMessage<TPtyHostRequest>(client, (message) => {
        if (message.type === 'start') {
          session = message.start.session;
          sendMessage(client, { type: 'sessions', sessions: [session] });
          sendMessage(client, {
            type: 'reply',
            requestId: message.requestId,
            result: session,
          });
        } else if (message.type === 'attach' && session) {
          sendMessage(client, {
            type: 'reply',
            requestId: message.requestId,
            result: { session, output },
          });
        } else if (message.type === 'write') {
          output += message.data;
          sendMessage(client, {
            type: 'output',
            sessionId: message.sessionId,
            data: message.data,
          });
        } else if (message.type === 'remove') {
          session = undefined;
          sendMessage(client, { type: 'sessions', sessions: [] });
        }
      });
    });
    await new Promise<void>((resolve) =>
      ptyHost.listen(0, '127.0.0.1', resolve),
    );
    const hostPort = (ptyHost.address() as AddressInfo).port;
    host.connect = () =>
      new Promise((resolve, reject) => {
        const client = createConnection(hostPort, '127.0.0.1');
        client.once('connect', () =>
          resolve({ socket: client, token: 'test-host-key' }),
        );
        client.once('error', reject);
      });
    vi.spyOn(
      TerminalAlertsService.prototype,
      'hostConnected',
    ).mockImplementation(() => {});
    vi.spyOn(
      TerminalAlertsService.prototype,
      'launchOptions',
    ).mockResolvedValue({ args: [], env: {} });
    testApp = await createIntegrationApp({ imports: [AgentTerminalsModule] });
    await testApp.app.listen(0, '127.0.0.1');
    const token = 'terminal-integration-token';
    await testApp.app
      .get(PrismaService)
      .agentSession.create({
        data: {
          tokenHash: createHash('sha256').update(token).digest('hex'),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
    const port = (
      (testApp.app.getHttpServer() as HttpServer).address() as AddressInfo
    ).port;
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
    await testApp?.close();
    testApp = undefined;
    hostSocket?.destroy();
    await new Promise<void>((resolve, reject) =>
      ptyHost.close((error) => (error ? reject(error) : resolve())),
    );
    hostSocket = undefined;
    host.connect = null;
    vi.restoreAllMocks();
  });

  it('starts a session, streams input, reattaches with history, and closes it', async () => {
    const { app, directory } = testApp!;
    const path = join(directory, 'project');
    await mkdir(path);
    const project = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path })
      .expect(201);
    const { id: projectId } = project.body as { id: number };
    const started = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/ai/terminals`)
      .send({ tool: 'cmd' })
      .expect(201);
    const { id: sessionId } = started.body as { id: string };
    expect(started.body).toMatchObject({
      projectId,
      projectName: 'Project',
      cwd: path,
      tool: 'cmd',
    });
    const attached: unknown = await socket!
      .timeout(5000)
      .emitWithAck(TERMINAL_EVENTS.attach, { sessionId });
    expect(attached).toMatchObject({ ok: true, output: '' });
    const received = new Promise<{ sessionId: string; data: string }>(
      (resolve) => socket!.once(TERMINAL_EVENTS.output, resolve),
    );
    socket!.emit(TERMINAL_EVENTS.input, {
      sessionId,
      data: 'hello terminal\r',
    });
    expect(await received).toMatchObject({
      sessionId,
      data: 'hello terminal\r',
    });

    socket!.disconnect();
    const reconnected = new Promise<void>((resolve, reject) => {
      socket!.once('connect', resolve);
      socket!.once('connect_error', reject);
    });
    socket!.connect();
    await reconnected;
    const replay: unknown = await socket!
      .timeout(5000)
      .emitWithAck(TERMINAL_EVENTS.attach, { sessionId });
    expect(replay).toMatchObject({ ok: true, output: 'hello terminal\r' });
    await request(app.getHttpServer())
      .delete(`/api/ai/terminals/${sessionId}`)
      .expect(204);
    await vi.waitFor(async () => {
      const list = await request(app.getHttpServer())
        .get('/api/ai/terminals')
        .expect(200);
      expect(list.body).toEqual([]);
    });
  }, 15000);
});
