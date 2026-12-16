import type { IPty } from 'node-pty';
import { execFile } from 'node:child_process';

type TWindowsPtyInternals = {
  _agent?: {
    _conoutSocketWorker?: { dispose(): void };
    _inSocket?: { destroy(): void };
  };
};

// node-pty 1.1.0 on Windows: kill() crashes its console-list helper, and an exited pty keeps a worker thread open.
export function stopPty(pty: IPty): void {
  if (process.platform !== 'win32') return pty.kill();

  execFile(
    'taskkill',
    ['/PID', String(pty.pid), '/T', '/F'],
    { windowsHide: true },
    () => {},
  );
}

export function releaseExitedPty(pty: IPty): void {
  if (process.platform !== 'win32') return;

  const agent = (pty as unknown as TWindowsPtyInternals)._agent;
  agent?._conoutSocketWorker?.dispose();
  agent?._inSocket?.destroy();
}
