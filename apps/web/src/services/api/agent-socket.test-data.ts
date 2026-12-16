import { vi } from "vitest";
import type { createAgentSocket } from "./socket";

type THandler = (...args: never[]) => void;

export function createFakeSocket() {
  const handlers = new Map<string, THandler[]>();
  const emitWithAck = vi.fn();

  const socket = {
    connected: true,
    active: true,
    on: vi.fn((event: string, handler: THandler) => {
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
    }),
    emit: vi.fn(),
    disconnect: vi.fn(),
    timeout: vi.fn(() => ({ emitWithAck })),
    emitWithAck,
    receive(event: string, ...args: unknown[]) {
      for (const handler of handlers.get(event) ?? []) (handler as (...values: unknown[]) => void)(...args);
    },
  };

  return socket;
}

export type TFakeSocket = ReturnType<typeof createFakeSocket>;

export function asAgentSocket(socket: TFakeSocket) {
  return socket as unknown as ReturnType<typeof createAgentSocket>;
}
