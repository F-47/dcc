import type {
  TTerminalExit,
  TTerminalOutput,
  TTerminalResize,
  TTerminalSession,
  TTerminalStart,
} from '@dcc/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
} from '@nestjs/common';
import { spawn, type IPty } from 'node-pty';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Subject } from 'rxjs';
import { findCommand } from '../ai-tools/installed-ai-tools.js';
import { KNOWN_AI_TOOLS } from '../ai-tools/known-ai-tools.js';
import { ProjectsService } from '../projects/projects.service.js';
import { releaseExitedPty, stopPty } from './pty-cleanup.js';

type TLiveSession = {
  session: TTerminalSession;
  pty: IPty;
  output: string;
};

const OUTPUT_LIMIT = 100_000;
const RUNNING_LIMIT = 8;

@Injectable()
export class AgentTerminalsService implements OnModuleDestroy {
  private readonly sessions = new Map<string, TLiveSession>();
  readonly output$ = new Subject<TTerminalOutput>();
  readonly exit$ = new Subject<TTerminalExit>();

  constructor(private readonly projectsService: ProjectsService) {}

  findForProject(projectId: number): TTerminalSession[] {
    return [...this.sessions.values()]
      .map(({ session }) => session)
      .filter((session) => session.projectId === projectId);
  }

  attach(sessionId: string): { session: TTerminalSession; output: string } {
    const { session, output } = this.get(sessionId);
    return { session, output };
  }

  async start(
    projectId: number,
    { tool, cols, rows }: TTerminalStart,
  ): Promise<TTerminalSession> {
    if (this.runningCount() >= RUNNING_LIMIT) {
      throw new BadRequestException(
        `Close a terminal first: at most ${RUNNING_LIMIT} can run at once.`,
      );
    }

    const project = await this.projectsService.findOne(projectId);
    const known = KNOWN_AI_TOOLS.find((candidate) => candidate.id === tool);
    const command = known ? await findCommand(known.command) : null;
    if (!known || !command) {
      throw new BadRequestException(`${known?.name ?? tool} isn't installed.`);
    }

    const pty = this.spawnPty(command, resolve(project.path), cols, rows);
    const live: TLiveSession = {
      session: {
        id: randomUUID(),
        projectId,
        tool,
        startedAt: new Date().toISOString(),
        exitCode: null,
        isRunning: true,
      },
      pty,
      output: '',
    };

    this.sessions.set(live.session.id, live);
    this.listen(live);

    return live.session;
  }

  write(sessionId: string, data: string): void {
    const live = this.sessions.get(sessionId);
    if (live?.session.isRunning) live.pty.write(data);
  }

  resize({ sessionId, cols, rows }: TTerminalResize): void {
    const live = this.sessions.get(sessionId);
    if (live?.session.isRunning) live.pty.resize(cols, rows);
  }

  remove(sessionId: string): void {
    const live = this.get(sessionId);
    this.stop(live);
    this.sessions.delete(sessionId);
  }

  onModuleDestroy(): void {
    for (const live of this.sessions.values()) this.stop(live);
    this.output$.complete();
    this.exit$.complete();
  }

  private get(sessionId: string): TLiveSession {
    const live = this.sessions.get(sessionId);
    if (!live) throw new NotFoundException('This terminal is closed.');

    return live;
  }

  private runningCount(): number {
    return [...this.sessions.values()].filter(
      ({ session }) => session.isRunning,
    ).length;
  }

  private spawnPty(command: string, cwd: string, cols: number, rows: number) {
    try {
      return spawn(command, [], {
        name: 'xterm-256color',
        cols,
        rows,
        cwd,
        env: process.env,
      });
    } catch (error) {
      throw new BadRequestException(`Couldn't start the terminal in ${cwd}.`, {
        cause: error,
      });
    }
  }

  private listen(live: TLiveSession): void {
    const sessionId = live.session.id;

    live.pty.onData((data) => {
      live.output = (live.output + data).slice(-OUTPUT_LIMIT);
      this.output$.next({ sessionId, data });
    });

    live.pty.onExit(({ exitCode }) => {
      live.session.isRunning = false;
      live.session.exitCode = exitCode;
      releaseExitedPty(live.pty);
      this.exit$.next({ sessionId, exitCode });
    });
  }

  private stop(live: TLiveSession): void {
    if (live.session.isRunning) stopPty(live.pty);
  }
}
