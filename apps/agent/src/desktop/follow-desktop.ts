import type { INestApplication } from '@nestjs/common';
import { distinctUntilChanged, map } from 'rxjs';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { folderPicked } from './desktop-folder-picker.js';
import { listenToDesktop, tellDesktop } from './desktop-messages.js';

export function followDesktop(app: INestApplication): void {
  const terminals = app.get(AgentTerminalsService);
  const countRunning = () =>
    terminals.findAll().filter(({ isRunning }) => isRunning).length;

  tellDesktop({ terminals: countRunning() });
  terminals.sessions$
    .pipe(map(countRunning), distinctUntilChanged())
    .subscribe((count) => tellDesktop({ terminals: count }));

  // The desktop app holds this pipe open, so it also closes when that app crashes. Only "quit" closes the terminals.
  listenToDesktop(
    (reply) => {
      if (reply === 'quit') terminals.removeAll();
      else folderPicked(reply.folder);
    },
    () => void app.close().finally(() => process.exit()),
  );
}

export function describeStartError(error: unknown, port: number): string {
  if (error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')
    return `Port ${port} is already in use. Close the other program or DevEye copy that uses it, then start DevEye again.`;

  return error instanceof Error ? error.message : String(error);
}
