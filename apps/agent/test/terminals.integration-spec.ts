import {
  AGENT_SOCKET_PATH,
  TERMINAL_EVENTS,
  TERMINAL_INPUT_MAX,
  type TTerminalSession,
} from '@deveye/shared';
import { APP_GUARD } from '@nestjs/core';
import { createHash, randomUUID } from 'node:crypto';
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
import { AuthGuard } from '../src/auth/auth.guard.js';
import { AuthModule } from '../src/auth/auth.module.js';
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
  let socketUrl: string;
  let session: TTerminalSession | undefined;
  let output: string;
  let stopHostOnAttach: boolean;
  const token = 'terminal-integration-token';
  const authorization = { Authorization: `Bearer ${token}` };

  beforeEach(async () => {
    output = '';
    session = undefined;
    stopHostOnAttach = false;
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
        } else if (message.type === 'attach') {
          if (stopHostOnAttach) {
            stopHostOnAttach = false;
            session = undefined;
            output = '';
            client.destroy();
            return;
          }
          sendMessage(client, {
            type: 'reply',
            requestId: message.requestId,
            ...(session?.id === message.sessionId
              ? { result: { session, output } }
              : { error: 'This terminal is closed.' }),
          });
        } else if (
          message.type === 'write' &&
          session?.id === message.sessionId
        ) {
          output += message.data;
          sendMessage(client, {
            type: 'output',
            sessionId: message.sessionId,
            data: message.data,
          });
        } else if (
          message.type === 'remove' &&
          session?.id === message.sessionId
        ) {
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
    testApp = await createIntegrationApp({
      imports: [AuthModule, AgentTerminalsModule],
      providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
    });
    await testApp.app.listen(0, '127.0.0.1');
    await testApp.app.get(PrismaService).agentSession.create({
      data: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const port = (
      (testApp.app.getHttpServer() as HttpServer).address() as AddressInfo
    ).port;
    socketUrl = `http://127.0.0.1:${port}`;
  });

  async function connectSocket(token?: string) {
    const client = io(socketUrl, {
      path: AGENT_SOCKET_PATH,
      transports: ['websocket'],
      auth: { token },
      autoConnect: false,
      reconnection: false,
    });
    try {
      await new Promise<void>((resolve, reject) => {
        client.once('connect', resolve);
        client.once('connect_error', reject);
        client.connect();
      });
      return client;
    } catch (error) {
      client.disconnect();
      throw error;
    }
  }

  afterEach(async () => {
    socket?.disconnect();
    socket = undefined;
    try {
      await testApp?.close();
    } finally {
      testApp = undefined;
      hostSocket?.destroy();
      hostSocket = undefined;
      host.connect = null;
      vi.restoreAllMocks();
      if (ptyHost.listening) {
        await new Promise<void>((resolve, reject) =>
          ptyHost.close((error) => (error ? reject(error) : resolve())),
        );
      }
    }
  });

  it('starts a session, streams input, reattaches with history, and closes it', async () => {
    const { app, directory } = testApp!;
    const http = request(app.getHttpServer());
    const path = join(directory, 'project');
    await mkdir(path);
    const client = await connectSocket(token);
    socket = client;
    const project = await http
      .post('/api/projects')
      .set(authorization)
      .send({ name: 'Project', path })
      .expect(201);
    const { id: projectId } = project.body as { id: number };
    const started = await http
      .post(`/api/projects/${projectId}/ai/terminals`)
      .set(authorization)
      .send({ tool: 'cmd' })
      .expect(201);
    const { id: sessionId } = started.body as { id: string };
    expect(started.body).toMatchObject({
      projectId,
      projectName: 'Project',
      cwd: path,
      tool: 'cmd',
    });
    const attached: unknown = await client
      .timeout(5000)
      .emitWithAck(TERMINAL_EVENTS.attach, { sessionId });
    expect(attached).toMatchObject({ ok: true, output: '' });
    const received = new Promise<{ sessionId: string; data: string }>(
      (resolve) => client.once(TERMINAL_EVENTS.output, resolve),
    );
    client.emit(TERMINAL_EVENTS.input, {
      sessionId,
      data: 'x'.repeat(TERMINAL_INPUT_MAX + 1),
    });
    client.emit(TERMINAL_EVENTS.input, {
      sessionId,
      data: 'hello terminal\r',
    });
    expect(await received).toMatchObject({
      sessionId,
      data: 'hello terminal\r',
    });

    client.disconnect();
    const reconnected = new Promise<void>((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });
    client.connect();
    await reconnected;
    const replay: unknown = await client
      .timeout(5000)
      .emitWithAck(TERMINAL_EVENTS.attach, { sessionId });
    expect(replay).toMatchObject({ ok: true, output: 'hello terminal\r' });

    const sessionsChanged = new Promise<TTerminalSession[]>((resolve) =>
      client.once(TERMINAL_EVENTS.sessions, resolve),
    );
    await http
      .delete(`/api/ai/terminals/${sessionId}`)
      .set(authorization)
      .expect(204);
    expect(await sessionsChanged).toEqual([]);
    await http.get('/api/ai/terminals').set(authorization).expect(200, []);
  }, 15000);

  it('fails an in-flight attach, clears stale sessions, and reconnects to the host', async () => {
    const http = request(testApp!.app.getHttpServer());
    const start = () =>
      http
        .post('/api/ai/terminals')
        .set(authorization)
        .send({ tool: 'cmd' })
        .expect(201);
    const started = await start();
    const initialSession = started.body as TTerminalSession;
    const { id: sessionId } = initialSession;
    await http
      .get('/api/ai/terminals')
      .set(authorization)
      .expect(200, [initialSession]);

    const client = await connectSocket(token);
    socket = client;
    const sessionsChanged = new Promise<TTerminalSession[]>((resolve) =>
      client.once(TERMINAL_EVENTS.sessions, resolve),
    );
    const originalHost = hostSocket;
    stopHostOnAttach = true;

    await expect(
      client.timeout(5000).emitWithAck(TERMINAL_EVENTS.attach, { sessionId }),
    ).resolves.toEqual({ ok: false, message: 'The terminal host stopped.' });
    expect(await sessionsChanged).toEqual([]);
    await http.get('/api/ai/terminals').set(authorization).expect(200, []);

    const restarted = await start();
    const { id: newSessionId } = restarted.body as TTerminalSession;
    expect(hostSocket).not.toBe(originalHost);
    expect(newSessionId).not.toBe(sessionId);
    await expect(
      client
        .timeout(5000)
        .emitWithAck(TERMINAL_EVENTS.attach, { sessionId: newSessionId }),
    ).resolves.toMatchObject({
      ok: true,
      session: { id: newSessionId },
      output: '',
    });
    await expect(
      client.timeout(5000).emitWithAck(TERMINAL_EVENTS.attach, { sessionId }),
    ).resolves.toEqual({ ok: false, message: 'This terminal is closed.' });
  }, 15000);

  it('disconnects the open sockets of a session that signs out, and no others', async () => {
    const { app } = testApp!;
    const otherToken = 'other-terminal-token';
    await app.get(PrismaService).agentSession.create({
      data: {
        tokenHash: createHash('sha256').update(otherToken).digest('hex'),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const signedOut = await connectSocket(token);
    socket = await connectSocket(otherToken);
    const disconnected = new Promise<string>((resolve) =>
      signedOut.once('disconnect', resolve),
    );

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set(authorization)
      .expect(200);

    expect(await disconnected).toBe('io server disconnect');
    await expect(
      socket
        .timeout(5000)
        .emitWithAck(TERMINAL_EVENTS.attach, { sessionId: randomUUID() }),
    ).resolves.toMatchObject({ ok: false });
  }, 15000);

  it('rejects terminal access without a valid session', async () => {
    const { app } = testApp!;
    const expired = 'expired-terminal-token';
    await app.get(PrismaService).agentSession.create({
      data: {
        tokenHash: createHash('sha256').update(expired).digest('hex'),
        expiresAt: new Date(0),
      },
    });

    await request(app.getHttpServer()).get('/api/ai/terminals').expect(401);

    for (const [token, message] of [
      [undefined, 'Authentication required.'],
      ['unknown-terminal-token', 'Invalid session.'],
      [expired, 'Session expired.'],
    ] as const) {
      await expect(
        connectSocket(token).then((client) => {
          client.disconnect();
        }),
      ).rejects.toThrow(message);
    }
  });

  it('distinguishes an invalid terminal ID from a closed session', async () => {
    socket = await connectSocket(token);

    await expect(
      socket.timeout(5000).emitWithAck(TERMINAL_EVENTS.attach, {
        sessionId: 'invalid',
      }),
    ).resolves.toEqual({ ok: false, message: 'Invalid terminal' });
    await expect(
      socket.timeout(5000).emitWithAck(TERMINAL_EVENTS.attach, {
        sessionId: randomUUID(),
      }),
    ).resolves.toEqual({ ok: false, message: 'This terminal is closed.' });
  });
});
