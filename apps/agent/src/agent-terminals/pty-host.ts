import { createHash, timingSafeEqual } from 'node:crypto';
import { rmSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import {
  onMessage,
  sendMessage,
  type TPtyHostEvent,
  type TPtyHostRequest,
} from './pty-host.protocol.js';
import { PtySessions } from './pty-sessions.js';

const FIRST_CONNECT_TIMEOUT_MS = 30_000;

const address = process.env.DCC_PTY_HOST_ADDRESS;
const token = process.env.DCC_PTY_HOST_TOKEN;
// Terminals inherit this process's environment and must not see the token.
delete process.env.DCC_PTY_HOST_TOKEN;
delete process.env.DCC_PTY_HOST_ADDRESS;

if (!address || !token) process.exit(1);

let agent: Socket | null = null;

const toAgent = (event: TPtyHostEvent) => {
  if (agent) sendMessage(agent, event);
};

const sessions = new PtySessions({
  output: (sessionId, data) => toAgent({ type: 'output', sessionId, data }),
  exit: (sessionId, exitCode) => {
    toAgent({ type: 'exit', sessionId, exitCode });
    exitIfUnused();
  },
  changed: (list) => toAgent({ type: 'sessions', sessions: list }),
});

function exitIfUnused(): void {
  if (!agent && sessions.runningCount() === 0) process.exit(0);
}

function hasToken(candidate: unknown): boolean {
  if (typeof candidate !== 'string') return false;

  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(candidate), digest(token!));
}

function handle(socket: Socket, request: TPtyHostRequest): void {
  const reply = (requestId: number, run: () => unknown) => {
    try {
      sendMessage(socket, { type: 'reply', requestId, result: run() });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendMessage(socket, { type: 'reply', requestId, error: message });
    }
  };

  switch (request.type) {
    case 'start':
      return reply(request.requestId, () => sessions.start(request.start));
    case 'attach':
      return reply(request.requestId, () => sessions.attach(request.sessionId));
    case 'write':
      return sessions.write(request.sessionId, request.data);
    case 'resize':
      return sessions.resize(request.sessionId, request.cols, request.rows);
    case 'remove':
      return sessions.remove(request.sessionId);
  }
}

const server = createServer((socket) => {
  let isTrusted = false;

  socket.on('error', () => {});
  socket.on('close', () => {
    if (agent !== socket) return;
    agent = null;
    exitIfUnused();
  });

  onMessage<TPtyHostRequest>(socket, (request) => {
    if (isTrusted) return handle(socket, request);
    if (request.type !== 'hello' || !hasToken(request.token)) {
      return socket.destroy();
    }

    isTrusted = true;
    agent?.destroy();
    agent = socket;
    sendMessage(socket, { type: 'sessions', sessions: sessions.list() });
  });
});

if (process.platform !== 'win32') rmSync(address, { force: true });
server.listen(address);
setTimeout(exitIfUnused, FIRST_CONNECT_TIMEOUT_MS).unref();
