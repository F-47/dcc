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
import {
  parsePackageManager,
  type TDevServer,
  type TStartDevServerPayload,
} from '@dcc/shared';
import { ProjectsService } from '../projects/projects.service.js';
import { readPackageJson } from '../projects/utils/package-json.utils.js';
import {
  appendOutput,
  buildRunArgs,
  completeLines,
  findLocalUrl,
} from './utils/dev-server.utils.js';
import { isPortInUse } from './utils/port.utils.js';

const execFileAsync = promisify(execFile);

function signalProcessGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
}

type TManagedDevServer = Omit<TDevServer, 'startedAt' | 'stoppedAt'> & {
  startedAt: Date;
  stoppedAt: Date | null;
  process: ChildProcess;
};

function isActive(server: TManagedDevServer): boolean {
  return server.status === 'STARTING' || server.status === 'RUNNING';
}

@Injectable()
export class DevServersService implements OnApplicationShutdown {
  private readonly logger = new Logger(DevServersService.name);
  private readonly servers = new Map<string, TManagedDevServer>();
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

  async start(
    projectId: number,
    options: TStartDevServerPayload,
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

    const id = randomUUID();

    const spawnOptions: SpawnOptions = {
      cwd: workspacePath,
      env: {
        ...process.env,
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

    console.log(child);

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
      output: [],
      process: child,
    };

    this.removeFinishedRuns(server);
    this.servers.set(id, server);

    const onOutput = (chunk: Buffer) => {
      const text = chunk.toString();

      appendOutput(server.output, text);

      if (server.url) return;

      const url = findLocalUrl(text);

      if (url) {
        server.url = url.href;
        server.port = Number(url.port);
      }
    };

    child.stdout?.on('data', onOutput);
    child.stderr?.on('data', onOutput);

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
      const lastLine = completeLines(server.output).at(-1)?.trim();

      server.status = 'CRASHED';
      server.error = lastLine ? `${reason}: ${lastLine}` : reason;
    });

    return this.toResponse(server);
  }

  async stop(projectId: number, serverId: string): Promise<TDevServer> {
    const server = this.getServer(projectId, serverId);

    if (server.status === 'STOPPED' || server.status === 'CRASHED') {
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
    const { workspacePath, script, port } = this.getServer(projectId, serverId);

    await this.stop(projectId, serverId);
    this.servers.delete(serverId);

    return this.start(projectId, {
      workspacePath,
      script,
      port: port ?? undefined,
    });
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
      const isFinished =
        server.status === 'STOPPED' || server.status === 'CRASHED';

      if (isSameScript && isFinished) {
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
      output: completeLines(server.output),
    };
  }
}
