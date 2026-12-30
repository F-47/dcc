import type { TTerminalSession } from '@deveye/shared';
import type { Socket } from 'node:net';
import { createInterface } from 'node:readline';

export type TPtyStart = {
  session: TTerminalSession;
  command: string;
  args: string[];
  env: Record<string, string>;
  cwd: string;
  cols: number;
  rows: number;
};

export type TPtyAttached = { session: TTerminalSession; output: string };

export type TPtyHostRequest =
  | { type: 'hello'; token: string }
  | { type: 'start'; requestId: number; start: TPtyStart }
  | { type: 'attach'; requestId: number; sessionId: string }
  | { type: 'write'; sessionId: string; data: string }
  | { type: 'resize'; sessionId: string; cols: number; rows: number }
  | { type: 'remove'; sessionId: string };

export type TPtyHostEvent =
  | { type: 'reply'; requestId: number; result?: unknown; error?: string }
  | { type: 'output'; sessionId: string; data: string }
  | { type: 'exit'; sessionId: string; exitCode: number }
  | { type: 'sessions'; sessions: TTerminalSession[] };

export function sendMessage(
  socket: Socket,
  message: TPtyHostRequest | TPtyHostEvent,
): void {
  if (socket.writable) socket.write(`${JSON.stringify(message)}\n`);
}

export function onMessage<T>(socket: Socket, handle: (message: T) => void) {
  createInterface({ input: socket, crlfDelay: Infinity }).on('line', (line) => {
    if (!line) return;

    try {
      handle(JSON.parse(line) as T);
    } catch {
      socket.destroy();
    }
  });
}
