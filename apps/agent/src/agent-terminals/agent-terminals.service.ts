import {
  isShell,
  TERMINAL_TOOL_NAMES,
  terminalStartSchema,
  type TAiChoice,
  type TAiToolId,
  type TTerminalExit,
  type TTerminalOutput,
  type TTerminalResize,
  type TTerminalSession,
  type TTerminalStart,
  type TTerminalTool,
} from '@deveye/shared';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Socket } from 'node:net';
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { firstValueFrom, Subject } from 'rxjs';
import { findCommand } from '../ai-tools/installed/installed-ai-tools.js';
import { KNOWN_AI_TOOLS } from '../ai-tools/installed/known-ai-tools.js';
import { ProjectsService } from '../projects/projects.service.js';
import { connectPtyHost } from './pty-host/connection.js';
import {
  onMessage,
  sendMessage,
  type TPtyAttached,
  type TPtyHostEvent,
  type TPtyHostRequest,
} from './pty-host/protocol.js';
import { TerminalAlertsService } from './alerts/terminal-alerts.service.js';
import { COMMAND_SHELL } from './shells.js';
import { writeTaskFile } from './task-file.js';

type TPendingRequest = {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
};

type TTerminalLaunch = Omit<TTerminalStart, 'tool'> & {
  tool: TTerminalTool;
  toolArgs?: string[];
  toolEnv?: Record<string, string>;
};
type TTerminalPlace = Pick<
  TTerminalSession,
  'projectId' | 'projectName' | 'serverId' | 'serverName' | 'folderName'
>;

@Injectable()
export class AgentTerminalsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentTerminalsService.name);
  private readonly pending = new Map<number, TPendingRequest>();
  private host: Promise<Socket> | null = null;
  private sessions: TTerminalSession[] = [];
  private nextRequestId = 1;
  private isClosing = false;
  private isHostOutdated = false;
  private hostUpdate: Promise<void> | null = null;
  readonly output$ = new Subject<TTerminalOutput>();
  readonly exit$ = new Subject<TTerminalExit>();
  readonly sessions$ = new Subject<TTerminalSession[]>();

  constructor(
    private readonly projectsService: ProjectsService,
    private readonly alerts: TerminalAlertsService,
  ) {}

  onModuleInit(): void {
    this.connect().catch((error: Error) =>
      this.logger.warn(`Terminal host unavailable: ${error.message}`),
    );
  }

  onModuleDestroy(): void {
    this.isClosing = true;
    void this.host?.then(
      (socket) => socket.end(),
      () => {},
    );
    this.output$.complete();
    this.exit$.complete();
    this.sessions$.complete();
  }

  findAll(): TTerminalSession[] {
    return this.sessions;
  }

  async attach(sessionId: string): Promise<TPtyAttached> {
    try {
      return await this.request<TPtyAttached>((requestId) => ({
        type: 'attach',
        requestId,
        sessionId,
      }));
    } catch (error) {
      throw new NotFoundException((error as Error).message);
    }
  }

  async start(
    projectId: number,
    data: TTerminalStart,
    toolArgs: string[] = [],
  ): Promise<TTerminalSession> {
    const project = await this.projectsService.findOne(projectId);
    return this.open({ ...data, toolArgs }, resolve(project.path), {
      projectId,
      projectName: project.name,
    });
  }

  async startWithTask(
    projectId: number,
    { tool, model }: TAiChoice,
    task: string,
  ): Promise<TTerminalSession> {
    return this.start(
      projectId,
      terminalStartSchema.parse({ tool }),
      findKnownTool(tool).promptArgs({ ...(await writeTaskFile(task)), model }),
    );
  }

  async startWithTaskInFolder(
    folder: string,
    folderName: string,
    { tool, model }: TAiChoice,
    task: string,
  ): Promise<TTerminalSession> {
    const toolArgs = findKnownTool(tool).promptArgs({
      ...(await writeTaskFile(task)),
      model,
    });
    return this.open(
      { ...terminalStartSchema.parse({ tool }), toolArgs },
      folder,
      { projectId: null, projectName: null, folderName },
    );
  }

  startInHome(data: TTerminalStart): Promise<TTerminalSession> {
    return this.open(data, homedir(), { projectId: null, projectName: null });
  }

  startSsh(
    server: { id: number; name: string },
    toolArgs: string[],
    toolEnv: Record<string, string>,
  ): Promise<TTerminalSession> {
    return this.open(
      { tool: 'ssh', cols: 120, rows: 30, toolArgs, toolEnv },
      homedir(),
      {
        projectId: null,
        projectName: null,
        serverId: server.id,
        serverName: server.name,
      },
    );
  }

  async runCommand(
    command: string,
    cwd: string,
    project: Pick<TTerminalSession, 'projectId' | 'projectName'>,
  ): Promise<TTerminalSession> {
    const isOtherFolder = project.projectId === null && cwd !== homedir();
    const session = await this.open(
      terminalStartSchema.parse({ tool: COMMAND_SHELL }),
      cwd,
      isOtherFolder
        ? { ...project, folderName: basename(cwd) || cwd }
        : project,
    );
    this.write(session.id, `${command}\r`);
    return session;
  }

  write(sessionId: string, data: string): void {
    this.alerts.userInput(sessionId, data);
    this.notify({ type: 'write', sessionId, data });
  }

  resize({ sessionId, cols, rows }: TTerminalResize): void {
    this.notify({ type: 'resize', sessionId, cols, rows });
  }

  remove(sessionId: string): void {
    if (!this.sessions.some((session) => session.id === sessionId)) {
      throw new NotFoundException('This terminal is closed.');
    }
    this.notify({ type: 'remove', sessionId });
  }

  removeAll(): void {
    for (const { id } of this.sessions) this.remove(id);
  }

  private async open(
    { tool, cols, rows, toolArgs = [], toolEnv = {} }: TTerminalLaunch,
    cwd: string,
    place: TTerminalPlace,
  ): Promise<TTerminalSession> {
    const command = await findCommand(commandFor(tool));
    if (!command) {
      throw new BadRequestException(
        `${TERMINAL_TOOL_NAMES[tool]} isn't installed.`,
      );
    }

    const session: TTerminalSession = {
      id: randomUUID(),
      ...place,
      tool,
      cwd,
      startedAt: new Date().toISOString(),
      exitCode: null,
      isRunning: true,
      isBusy: false,
    };

    try {
      await this.connect();
      await (this.hostUpdate ??= this.replaceOutdatedHost().finally(() => {
        this.hostUpdate = null;
      }));
      const { args, env } = await this.alerts.launchOptions(session.id, tool);

      return await this.request<TTerminalSession>((requestId) => ({
        type: 'start',
        requestId,
        start: {
          session,
          command,
          args: [...args, ...toolArgs],
          env: { ...env, ...toolEnv },
          cwd,
          cols,
          rows,
        },
      }));
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }

  // The host outlives the agent to keep terminals open, so after an update it may still run the old code.
  private async replaceOutdatedHost(): Promise<void> {
    if (!this.isHostOutdated) return;
    if (this.sessions.some(({ isRunning }) => isRunning)) return;

    const socket = await this.connect();
    socket.end();
    if (!socket.closed) await once(socket, 'close');
    await this.connect({ startNew: true });
  }

  private connect(options?: { startNew: boolean }): Promise<Socket> {
    this.host ??= connectPtyHost(options).then(
      async ({ socket, token, isOutdated }) => {
        this.alerts.hostConnected(token);
        this.listen(socket);
        this.isHostOutdated = isOutdated;
        if (isOutdated) await firstValueFrom(this.sessions$);
        return socket;
      },
      (error: Error) => {
        this.host = null;
        throw error;
      },
    );

    return this.host;
  }

  private listen(socket: Socket): void {
    onMessage<TPtyHostEvent>(socket, (event) => this.receive(event));
    socket.on('error', () => {});
    socket.on('close', () => {
      this.host = null;
      for (const request of this.pending.values()) {
        request.reject(new Error('The terminal host stopped.'));
      }
      this.pending.clear();

      if (this.isClosing) return;
      this.alerts.hostClosed();
      this.updateSessions([]);
    });
  }

  private receive(event: TPtyHostEvent): void {
    switch (event.type) {
      case 'reply': {
        const request = this.pending.get(event.requestId);
        this.pending.delete(event.requestId);
        if (event.error) request?.reject(new Error(event.error));
        else request?.resolve(event.result);
        return;
      }
      case 'output':
        return this.output$.next({
          sessionId: event.sessionId,
          data: event.data,
        });
      case 'exit':
        return this.exit$.next({
          sessionId: event.sessionId,
          exitCode: event.exitCode,
        });
      case 'sessions':
        return this.updateSessions(event.sessions);
    }
  }

  private updateSessions(sessions: TTerminalSession[]): void {
    this.sessions = sessions;
    this.sessions$.next(sessions);
    this.alerts.sessionsChanged(sessions);
  }

  private async request<T>(
    build: (requestId: number) => TPtyHostRequest,
  ): Promise<T> {
    const socket = await this.connect();
    const requestId = this.nextRequestId++;

    return new Promise<T>((resolve, reject) => {
      this.pending.set(requestId, {
        resolve: resolve as (result: unknown) => void,
        reject,
      });
      sendMessage(socket, build(requestId));
    });
  }

  private notify(request: TPtyHostRequest): void {
    void this.host?.then(
      (socket) => sendMessage(socket, request),
      () => {},
    );
  }
}

function commandFor(tool: TTerminalTool): string {
  return isShell(tool) || tool === 'ssh' ? tool : findKnownTool(tool).command;
}

function findKnownTool(tool: TAiToolId) {
  const known = KNOWN_AI_TOOLS.find((candidate) => candidate.id === tool);
  if (!known) throw new BadRequestException(`Unknown tool ${tool}.`);

  return known;
}
