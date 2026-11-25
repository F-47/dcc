import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  type OnApplicationShutdown,
} from '@nestjs/common';
import {
  execFile,
  spawn,
  type ChildProcess,
  type SpawnOptions,
} from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { isAbsolute, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { Subject } from 'rxjs';
import {
  parsePackageManager,
  type TDevServer,
  type TDevServerLog,
  type TDevServerLogsAppended,
  type TStartDevServerPayload,
} from '@dcc/shared';
import { ProjectsService } from '../projects/projects.service.js';
import { readPackageJson } from '../common/package-json.js';
import { buildRunArgs, findLocalUrl } from './dev-server.command.js';
import {
  appendOutput,
  createLogBuffer,
  flushPending,
  type TLogBuffer,
  type TLogStream,
} from './dev-server.logs.js';
import { isPortInUse } from './port.js';

const execFileAsync = promisify(execFile);

function signalProcessGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
}

type TManagedDevServer = Omit<TDevServer, 'startedAt' | 'stoppedAt'> &
  TLogBuffer & {
    startedAt: Date;
    stoppedAt: Date | null;
    process: ChildProcess;
  };

function isActive(server: TManagedDevServer): boolean {
  return server.status === 'STARTING' || server.status === 'RUNNING';
}

function isFinished(server: Pick<TDevServer, 'status'>): boolean {
  return server.status === 'STOPPED' || server.status === 'CRASHED';
}

@Injectable()
export class DevServersService implements OnApplicationShutdown {
  private readonly logger = new Logger(DevServersService.name);
  private readonly servers = new Map<string, TManagedDevServer>();
  private readonly logsAppended = new Subject<TDevServerLogsAppended>();
  readonly logsAppended$ = this.logsAppended.asObservable();

  private get serversValue(): TManagedDevServer[] {
    return [...this.servers.values()];
  }

  constructor(private readonly projectsService: ProjectsService) {}

  async onApplicationShutdown(): Promise<void> {
    const active = this.serversValue.filter(isActive);

    await Promise.allSettled(
      active.map((server) => this.stop(server.projectId, server.id)),
    );
  }

  findAll(): TDevServer[] {
    return this.serversValue.map((server) => this.toResponse(server));
  }

  findAllByProject(projectId: number): TDevServer[] {
    return this.serversValue
      .filter((server) => server.projectId === projectId)
      .map((server) => this.toResponse(server));
  }

  getLogs(projectId: number, serverId: string): TDevServerLog[] {
    return [...this.getServer(projectId, serverId).logs];
  }

  start(
    projectId: number,
    options: TStartDevServerPayload,
  ): Promise<TDevServer> {
    return this.launch(projectId, options);
  }

  private async launch(
    projectId: number,
    options: TStartDevServerPayload,
    previous?: TManagedDevServer,
  ): Promise<TDevServer> {
    const project = await this.projectsService.findOne(projectId);
    const projectPath = resolve(project.path);

    const workspacePath = resolve(projectPath, options.workspacePath);
    const workspaceRelativePath = relative(projectPath, workspacePath);

    if (
      isAbsolute(workspaceRelativePath) ||
      workspaceRelativePath === '..' ||
      workspaceRelativePath.startsWith(
        `..${process.platform === 'win32' ? '\\' : '/'}`,
      )
    ) {
      throw new BadRequestException(
        'Workspace path must be inside the project directory',
      );
    }

    const workspacePackageJson = await readPackageJson(workspacePath).catch(
      () => null,
    );

    const scriptCommand = workspacePackageJson?.scripts?.[options.script];

    if (!scriptCommand) {
      throw new BadRequestException(
        `Script "${options.script}" does not exist in the selected workspace`,
      );
    }

    const workspace = project.packages.find(
      (pkg) => resolve(projectPath, pkg.path) === workspacePath,
    );
    const packageManager = parsePackageManager(
      workspace?.packageManager ?? project.metadata?.packageManager,
    );

    if (!packageManager) {
      throw new BadRequestException(
        'Unable to detect the project package manager',
      );
    }

    if (options.port !== undefined) {
      await this.ensurePortAvailable(options.port);
    }

    if (previous && this.servers.get(previous.id) !== previous) {
      throw new ConflictException(
        'Development server changed while it was restarting',
      );
    }

    const id = previous?.id ?? randomUUID();

    const spawnOptions: SpawnOptions = {
      cwd: workspacePath,
      env: {
        ...process.env,
        // Set for the agent in main.ts. A project's own scripts keep Windows' normal lookup.
        NoDefaultCurrentDirectoryInExePath: undefined,
        ...(options.port !== undefined ? { PORT: String(options.port) } : {}),
      },
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    };

    const args = buildRunArgs(
      packageManager,
      options.script,
      scriptCommand,
      options.port,
    );

    const child =
      process.platform === 'win32'
        ? spawn(`${packageManager} ${args.join(' ')}`, {
            ...spawnOptions,
            shell: true,
          })
        : spawn(packageManager, args, spawnOptions);

    const server: TManagedDevServer = {
      id,
      projectId,
      projectName: project.name,
      workspacePath: options.workspacePath,
      script: options.script,
      packageManager,
      port: options.port ?? null,
      url: null,
      pid: child.pid ?? null,
      status: 'STARTING',
      startedAt: new Date(),
      stoppedAt: null,
      error: null,
      ...createLogBuffer(previous),
      process: child,
    };

    const firstSeq = server.nextSeq;

    this.removeFinishedRuns(server);
    this.servers.set(id, server);

    const onOutput = (stream: TLogStream, chunk: string) => {
      const logs = appendOutput(server, stream, chunk);

      this.publishLogs(server, logs);

      if (server.url) return;

      const url = findLocalUrl(logs.map((log) => log.text).join('\n'));

      if (url) {
        server.url = url.href;
        server.port = Number(url.port);
      }
    };

    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => onOutput('stdout', chunk));
    child.stderr?.on('data', (chunk: string) => onOutput('stderr', chunk));

    child.once('spawn', () => {
      if (server.status === 'STARTING') {
        server.status = 'RUNNING';
      }
    });

    child.once('error', (error) => {
      server.status = 'CRASHED';
      server.error = error.message;
      server.stoppedAt = new Date();
    });

    child.once('close', (code, signal) => {
      server.stoppedAt ??= new Date();
      this.publishLogs(server, flushPending(server));

      if (server.status === 'CRASHED') return;

      if (
        server.status === 'STOPPING' ||
        server.status === 'STOPPED' ||
        code === 0
      ) {
        server.status = 'STOPPED';
        return;
      }

      const reason = `Process exited with ${code !== null ? `code ${code}` : `signal ${signal}`}`;
      const lastLine = server.logs
        .filter((log) => log.seq >= firstSeq)
        .at(-1)
        ?.text.trim();

      server.status = 'CRASHED';
      server.error = lastLine ? `${reason}: ${lastLine}` : reason;
    });

    return this.toResponse(server);
  }

  async stop(projectId: number, serverId: string): Promise<TDevServer> {
    const server = this.getServer(projectId, serverId);

    if (isFinished(server)) {
      return this.toResponse(server);
    }

    server.status = 'STOPPING';

    const pid = server.pid;

    if (pid) {
      if (process.platform === 'win32') {
        await execFileAsync('taskkill', [
          '/PID',
          String(pid),
          '/T',
          '/F',
        ]).catch(() => null);
      } else {
        signalProcessGroup(pid, 'SIGTERM');

        await this.waitForExit(server.process, 5000);

        if (
          server.process.exitCode === null &&
          server.process.signalCode === null
        ) {
          signalProcessGroup(pid, 'SIGKILL');
        }
      }
    }

    await this.waitForExit(server.process, 1000);

    if (
      server.process.exitCode !== null ||
      server.process.signalCode !== null
    ) {
      server.status = 'STOPPED';
      server.stoppedAt ??= new Date();
    }

    return this.toResponse(server);
  }

  async remove(projectId: number, serverId: string): Promise<void> {
    await this.stop(projectId, serverId);
    this.servers.delete(serverId);
  }

  async restart(projectId: number, serverId: string): Promise<TDevServer> {
    const previous = this.getServer(projectId, serverId);
    const { workspacePath, script, port } = previous;

    const stopped = await this.stop(projectId, serverId);

    if (!isFinished(stopped)) {
      throw new ConflictException("Couldn't stop the development server");
    }

    return this.launch(
      projectId,
      { workspacePath, script, port: port ?? undefined },
      previous,
    );
  }

  private publishLogs(server: TManagedDevServer, logs: TDevServerLog[]): void {
    const isCurrentRun = this.servers.get(server.id) === server;

    if (logs.length > 0 && isCurrentRun) {
      this.logsAppended.next({ serverId: server.id, logs });
    }
  }

  private async ensurePortAvailable(port: number): Promise<void> {
    const owner = this.serversValue.find(
      (server) => server.port === port && isActive(server),
    );

    if (owner) {
      throw new ConflictException(
        `Port ${port} is already used by ${owner.projectName} (${owner.script})`,
      );
    }

    const inUse = await isPortInUse(port).catch((error: unknown) => {
      this.logger.error(`Port check for ${port} failed`, error);
      throw new InternalServerErrorException(
        `Couldn't check whether port ${port} is free`,
      );
    });

    if (inUse) {
      throw new ConflictException(
        `Port ${port} is already in use by another process`,
      );
    }
  }

  private getServer(projectId: number, serverId: string): TManagedDevServer {
    const server = this.servers.get(serverId);

    if (!server || server.projectId !== projectId) {
      throw new NotFoundException('Development server not found');
    }

    return server;
  }

  private removeFinishedRuns(next: TManagedDevServer): void {
    for (const [id, server] of this.servers) {
      const isSameScript =
        server.projectId === next.projectId &&
        server.workspacePath === next.workspacePath &&
        server.script === next.script;

      if (isSameScript && isFinished(server)) {
        this.servers.delete(id);
      }
    }
  }

  private async waitForExit(
    child: ChildProcess,
    timeout: number,
  ): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null) {
      return;
    }

    await new Promise<void>((resolvePromise) => {
      const timer = setTimeout(() => {
        child.removeListener('exit', onExit);
        resolvePromise();
      }, timeout);

      const onExit = () => {
        clearTimeout(timer);
        resolvePromise();
      };

      child.once('exit', onExit);
    });
  }

  private toResponse(server: TManagedDevServer): TDevServer {
    return {
      id: server.id,
      projectId: server.projectId,
      projectName: server.projectName,
      workspacePath: server.workspacePath,
      script: server.script,
      packageManager: server.packageManager,
      port: server.port,
      url: server.url,
      pid: server.pid,
      status: server.status,
      startedAt: server.startedAt.toISOString(),
      stoppedAt: server.stoppedAt?.toISOString() ?? null,
      error: server.error,
    };
  }
}
