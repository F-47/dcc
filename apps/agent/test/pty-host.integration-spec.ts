import { randomBytes, randomUUID } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createConnection, type Socket } from 'node:net';
import { isAbsolute, join, relative } from 'node:path';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import {
  onMessage,
  sendMessage,
  type TPtyHostEvent,
  type TPtyHostRequest,
} from '../src/agent-terminals/pty-host/protocol.js';

describe('Terminal host reconnection (integration)', () => {
  it('retains a real terminal and its output across authenticated reconnects', async () => {
    const testRoot = import.meta.dirname;
    const directory = await mkdtemp(join(testRoot, 'pty-host-fixture-'));
    const relativeDirectory = relative(testRoot, directory);
    if (
      !relativeDirectory.startsWith('pty-host-fixture-') ||
      isAbsolute(relativeDirectory) ||
      relativeDirectory.includes('..')
    ) {
      throw new Error('Unexpected terminal fixture directory');
    }
    const projectPath = join(directory, 'project');
    await mkdir(projectPath);
    const source = join(testRoot, '../src/agent-terminals/pty-host');
    for (const file of [
      'host',
      'protocol',
      'sessions',
      'program-status',
      'cleanup',
    ]) {
      const ts = await readFile(join(source, `${file}.ts`), 'utf8');
      const compiled = transpileModule(ts, {
        compilerOptions: {
          module: ModuleKind.ESNext,
          target: ScriptTarget.ES2022,
        },
      });
      await writeFile(join(directory, `${file}.js`), compiled.outputText);
    }
    const address =
      process.platform === 'win32'
        ? `\\\\.\\pipe\\deveye-integration-${randomUUID()}`
        : join(directory, 'host.sock');
    const token = randomBytes(32).toString('hex');
    let child: ChildProcess | undefined;
    let socket: Socket | undefined;
    const events: TPtyHostEvent[] = [];

    const connect = async () => {
      let connected: Socket | undefined;
      await vi.waitFor(
        async () => {
          connected = await new Promise<Socket>((resolve, reject) => {
            const client = createConnection(address);
            client.once('connect', () => resolve(client));
            client.once('error', reject);
          });
        },
        { timeout: 10000, interval: 100 },
      );
      onMessage<TPtyHostEvent>(connected!, (event) => events.push(event));
      return connected!;
    };

    const request = async (
      message: TPtyHostRequest & { requestId: number },
    ) => {
      sendMessage(socket!, message);
      let reply: Extract<TPtyHostEvent, { type: 'reply' }> | undefined;
      await vi.waitFor(
        () => {
          reply = events.find(
            (event): event is Extract<TPtyHostEvent, { type: 'reply' }> =>
              event.type === 'reply' && event.requestId === message.requestId,
          );
          expect(reply).toBeDefined();
        },
        { timeout: 10000 },
      );
      if (reply!.error) throw new Error(reply!.error);
      return reply!.result;
    };

    try {
      child = spawn(process.execPath, [join(directory, 'host.js')], {
        cwd: directory,
        env: {
          ...process.env,
          DEVEYE_PTY_HOST_ADDRESS: address,
          DEVEYE_PTY_HOST_TOKEN: token,
        },
        stdio: 'ignore',
        windowsHide: true,
      });
      socket = await connect();
      sendMessage(socket, { type: 'hello', token });
      const sessionId = randomUUID();
      const session = {
        id: sessionId,
        projectId: null,
        projectName: null,
        tool: 'cmd' as const,
        cwd: projectPath,
        startedAt: new Date().toISOString(),
        exitCode: null,
        isRunning: true,
        isBusy: false,
      };
      await request({
        type: 'start',
        requestId: 1,
        start: {
          session,
          command: process.execPath,
          args: ['-i'],
          env: {},
          cwd: projectPath,
          cols: 100,
          rows: 30,
        },
      });

      const untrusted = await connect();
      try {
        const disconnected = once(untrusted, 'close', {
          signal: AbortSignal.timeout(5000),
        });
        sendMessage(untrusted, { type: 'hello', token: 'wrong-host-token' });
        await disconnected;
      } finally {
        untrusted.destroy();
      }

      sendMessage(socket, {
        type: 'write',
        sessionId,
        data: "console.log(['HOST','-RECONNECT'].join(''))\r",
      });
      await vi.waitFor(
        () =>
          expect(
            events.some(
              (event) =>
                event.type === 'output' &&
                event.data.includes('HOST-RECONNECT'),
            ),
          ).toBe(true),
        { timeout: 10000 },
      );

      socket.destroy();
      socket = await connect();
      sendMessage(socket, { type: 'hello', token });
      const attached = await request({
        type: 'attach',
        requestId: 2,
        sessionId,
      });
      expect(attached).toMatchObject({
        session: { id: sessionId, isRunning: true },
      });
      expect((attached as { output: string }).output).toContain(
        'HOST-RECONNECT',
      );
      sendMessage(socket, {
        type: 'write',
        sessionId,
        data: 'process.exit(0)\r',
      });
      await vi.waitFor(
        () =>
          expect(
            events.some(
              (event) => event.type === 'exit' && event.sessionId === sessionId,
            ),
          ).toBe(true),
        { timeout: 10000 },
      );
      sendMessage(socket, { type: 'remove', sessionId });
      socket.end();
      await vi.waitFor(() => expect(child?.exitCode).toBe(0), {
        timeout: 10000,
      });
    } finally {
      socket?.destroy();
      if (child && child.exitCode === null && child.signalCode === null) {
        child.kill();
        await new Promise<void>((resolve) =>
          child!.once('exit', () => resolve()),
        );
      }
      await rm(directory, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
    }
  }, 45000);
});
