import type { TTerminalSession } from '@dcc/shared';
import { spawn, type IPty } from 'node-pty';
import type { TPtyAttached, TPtyStart } from './pty-host.protocol.js';
import { releaseExitedPty, stopPty } from './pty-cleanup.js';

type TLiveSession = {
  session: TTerminalSession;
  pty: IPty;
  output: string;
  lastInputAt: number;
  idleTimer?: NodeJS.Timeout;
};

type TPtySessionsListener = {
  output: (sessionId: string, data: string) => void;
  exit: (sessionId: string, exitCode: number) => void;
  changed: (sessions: TTerminalSession[]) => void;
};

const OUTPUT_LIMIT = 100_000;
const RUNNING_LIMIT = 8;
const ECHO_WINDOW_MS = 500;
const IDLE_AFTER_MS = 1_500;

export class PtySessions {
  private readonly sessions = new Map<string, TLiveSession>();

  constructor(private readonly listener: TPtySessionsListener) {}

  list(): TTerminalSession[] {
    return [...this.sessions.values()].map(({ session }) => session);
  }

  runningCount(): number {
    return this.list().filter((session) => session.isRunning).length;
  }

  attach(sessionId: string): TPtyAttached {
    const live = this.sessions.get(sessionId);
    if (!live) throw new Error('This terminal is closed.');

    return { session: live.session, output: live.output };
  }

  start({ session, ...spawnOptions }: TPtyStart): TTerminalSession {
    if (this.runningCount() >= RUNNING_LIMIT) {
      throw new Error(
        `Close a terminal first: at most ${RUNNING_LIMIT} can run at once.`,
      );
    }

    const live: TLiveSession = {
      session,
      pty: spawnPty(spawnOptions),
      output: '',
      lastInputAt: 0,
    };

    this.sessions.set(session.id, live);
    this.listen(live);
    this.publish();

    return session;
  }

  write(sessionId: string, data: string): void {
    const live = this.sessions.get(sessionId);
    if (!live?.session.isRunning) return;

    live.lastInputAt = Date.now();
    live.pty.write(data);
  }

  resize(sessionId: string, cols: number, rows: number): void {
    const live = this.sessions.get(sessionId);
    if (!live?.session.isRunning) return;

    live.lastInputAt = Date.now();
    live.pty.resize(cols, rows);
  }

  remove(sessionId: string): void {
    const live = this.sessions.get(sessionId);
    if (!live) return;

    clearTimeout(live.idleTimer);
    if (live.session.isRunning) stopPty(live.pty);
    this.sessions.delete(sessionId);
    this.publish();
  }

  private listen(live: TLiveSession): void {
    const sessionId = live.session.id;

    live.pty.onData((data) => {
      live.output = (live.output + data).slice(-OUTPUT_LIMIT);
      this.listener.output(sessionId, data);
      this.trackActivity(live);
    });

    live.pty.onExit(({ exitCode }) => {
      clearTimeout(live.idleTimer);
      live.session.isRunning = false;
      live.session.isBusy = false;
      live.session.exitCode = exitCode;
      releaseExitedPty(live.pty);
      this.listener.exit(sessionId, exitCode);
      this.publish();
    });
  }

  // Output right after typing or resizing is the tool echoing or redrawing, not working.
  private trackActivity(live: TLiveSession): void {
    if (Date.now() - live.lastInputAt < ECHO_WINDOW_MS) return;

    clearTimeout(live.idleTimer);
    live.idleTimer = setTimeout(() => this.setBusy(live, false), IDLE_AFTER_MS);
    this.setBusy(live, true);
  }

  private setBusy(live: TLiveSession, isBusy: boolean): void {
    if (live.session.isBusy === isBusy) return;

    live.session.isBusy = isBusy;
    this.publish();
  }

  private publish(): void {
    this.listener.changed(this.list());
  }
}

function spawnPty({
  command,
  args,
  env,
  cwd,
  cols,
  rows,
}: Omit<TPtyStart, 'session'>) {
  try {
    return spawn(command, args, {
      name: 'xterm-256color',
      cols,
      rows,
      cwd,
      env: { ...process.env, ...env },
    });
  } catch {
    throw new Error(`Couldn't start the terminal in ${cwd}.`);
  }
}
