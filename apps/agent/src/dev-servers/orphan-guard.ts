import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GUARD_SCRIPT = fileURLToPath(
  new URL('./orphan-guard.process.js', import.meta.url),
);

let guard: ChildProcess | null = null;

// A separate process, because an agent that is killed can't stop its servers itself.
export function guardServer(server: ChildProcess, startedAt: Date): void {
  const { pid } = server;
  if (!pid) return;

  guard ??= startGuard();
  report(pid, startedAt.getTime());
  server.once('exit', () => report(pid, null));
}

function report(pid: number, startedAt: number | null): void {
  guard?.stdin?.write(`${JSON.stringify({ pid, startedAt })}\n`);
}

function startGuard(): ChildProcess {
  const child = spawn(process.execPath, [GUARD_SCRIPT], {
    detached: true,
    windowsHide: true,
    stdio: ['pipe', 'ignore', 'ignore'],
  });

  child.stdin.on('error', () => {});
  child.once('error', () => {});
  child.once('exit', () => {
    if (guard === child) guard = null;
  });
  child.unref();

  return child;
}
