import type { INestApplication } from '@nestjs/common';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { listenToDesktop } from './desktop-messages.js';

export function followDesktop(app: INestApplication): void {
  const terminals = app.get(AgentTerminalsService);
  // The desktop app holds this pipe open, so it also closes when that app crashes. Only "quit" closes the terminals.
  listenToDesktop(
    () => terminals.removeAll(),
    () => void app.close().finally(() => process.exit()),
  );
}

export function describeStartError(error: unknown, port: number): string {
  if (error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')
    return `Port ${port} is already in use. Close the other program or DCC copy that uses it, then start DCC again.`;

  return error instanceof Error ? error.message : String(error);
}
