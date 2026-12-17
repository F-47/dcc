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
import { once } from 'node:events';
import { stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { Subject } from 'rxjs';
import {
  devServerLabel,
  parsePackageManager,
  type TDevServer,
  type TDevServerKind,
  type TDevServerLog,
  type TDevServerLogsAppended,
  type TDevServerWorkflow,
  type TPackageManager,
  type TStartDevServerPayload,
  type TStartDevServerRequest,
  type TStartTestRunPayload,
} from '@dcc/shared';
import { errorCodeOf } from '../common/file-checks.js';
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
    if (errorCodeOf(error) !== 'ESRCH') throw error;
  }
}

type TManagedDevServer = Omit<TDevServer, 'startedAt' | 'stoppedAt'> &
  TLogBuffer & {
    startedAt: Date;
    stoppedAt: Date | null;
    cwd: string;
    process: ChildProcess;
  };

type TProject = Awaited<ReturnType<ProjectsService['findOne']>>;

type TRunPlan = {
  script: string | null;
  command: string | null;
  packageManager: TPackageManager | null;
  file: string;
  args: string[];
  useShell: boolean;
};

type TLaunch = {
  kind: TDevServerKind;
  projectId: number | null;
  projectName: string | null;
  workflow: TDevServerWorkflow | null;
  cwd: string;
  workspacePath: string;
  plan: TRunPlan;
  port?: number;
};

function planCommand(command: string): TRunPlan {
  return {
    script: null,
    command,
    packageManager: null,
    file: command,
    args: [],
    useShell: true,
  };
}

function isActive(server: TManagedDevServer): boolean {
  return server.status === 'STARTING' || server.status === 'RUNNING';
}

function hasExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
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

  private get allServers(): TManagedDevServer[] {
    return [...this.servers.values()];
  }

  constructor(private readonly projectsService: ProjectsService) {}

  async onApplicationShutdown(): Promise<void> {
    const active = this.allServers.filter(isActive);

    await Promise.allSettled(active.map((server) => this.stop(server.id)));
  }

  findAll(): TDevServer[] {
    return this.allServers
      .filter((server) => server.kind === 'SERVER')
      .map((server) => this.toResponse(server));
  }

  findAllByProject(
    projectId: number,
    kind: TDevServerKind = 'SERVER',
  ): TDevServer[] {
    return this.allServers
      .filter(
        (server) => server.projectId === projectId && server.kind === kind,
      )
      .map((server) => this.toResponse(server));
  }

  findOne(serverId: string): TDevServer {
    return this.toResponse(this.getServer(serverId));
  }

  findActive(
    match: Pick<
      TDevServer,
      'projectId' | 'workspacePath' | 'script' | 'command'
    >,
    kind: TDevServerKind = 'SERVER',
  ): TDevServer | null {
    const server = this.allServers.find(
      (candidate) =>
        isActive(candidate) &&
        candidate.kind === kind &&
        candidate.projectId === match.projectId &&
        candidate.workspacePath === match.workspacePath &&
        candidate.script === match.script &&
        candidate.command === match.command,
    );

    return server ? this.toResponse(server) : null;
  }

  getLogs(serverId: string): TDevServerLog[] {
    return [...this.getServer(serverId).logs];
  }

  async start(
    projectId: number,
    options: TStartDevServerRequest,
    workflow: TDevServerWorkflow | null = null,
  ): Promise<TDevServer> {
    return this.spawnServer(
      await this.planProjectLaunch(projectId, options, workflow),
    );
  }

  async startTestRun(
    projectId: number,
    options: TStartTestRunPayload,
  ): Promise<TDevServer> {
    const launch = await this.planProjectLaunch(
      projectId,
      options,
      null,
      'TEST',
    );

    if (this.findActive({ ...options, projectId, command: null }, 'TEST')) {
      throw new ConflictException(`"${options.script}" is already running`);
    }

    return this.spawnServer(launch);
  }

  async startInFolder(
    cwd: string,
    command: string,
    workflow: TDevServerWorkflow | null = null,
  ): Promise<TDevServer> {
    return this.spawnServer(
      await this.planFolderLaunch(cwd, command, workflow),
    );
  }

  private async planProjectLaunch(
    projectId: number,
    options: TStartDevServerRequest,
    workflow: TDevServerWorkflow | null,
    kind: TDevServerKind = 'SERVER',
  ): Promise<TLaunch> {
    const project = await this.projectsService.findOne(projectId);
    const projectPath = resolve(project.path);

    const workspacePath = resolve(projectPath, options.workspacePath);
    const workspaceRelativePath = relative(projectPath, workspacePath);

    if (
      isAbsolute(workspaceRelativePath) ||
      workspaceRelativePath === '..' ||
      workspaceRelativePath.startsWith(`..${sep}`)
    ) {
      throw new BadRequestException(
        'Workspace path must be inside the project directory',
      );
    }

    const plan =
      'command' in options
        ? planCommand(options.command)
        : await this.planScript(project, projectPath, workspacePath, options);

    return {
      kind,
      projectId,
      projectName: project.name,
      workflow,
      cwd: workspacePath,
      workspacePath: options.workspacePath,
      plan,
      port: options.port,
    };
  }

  private async planFolderLaunch(
    cwd: string,
    command: string,
    workflow: TDevServerWorkflow | null,
  ): Promise<TLaunch> {
    const folder = resolve(cwd);
    const isFolder = await stat(folder).then(
      (info) => info.isDirectory(),
      () => false,
    );

    if (!isFolder) {
      throw new BadRequestException(`Folder "${folder}" does not exist`);
    }

    return {
      kind: 'SERVER',
      projectId: null,
      projectName: null,
      workflow,
      cwd: folder,
      workspacePath: folder,
      plan: planCommand(command),
    };
  }

  private async spawnServer(
    launch: TLaunch,
    previous?: TManagedDevServer,
  ): Promise<TDevServer> {
    const { plan } = launch;
    if (launch.port !== undefined) {
      await this.ensurePortAvailable(launch.port);
    }

    if (previous && this.servers.get(previous.id) !== previous) {
      throw new ConflictException(
        'Development server changed while it was restarting',
      );
    }

    const id = previous?.id ?? randomUUID();

    const spawnOptions: SpawnOptions = {
      cwd: launch.cwd,
      env: {
        ...process.env,
        // Set for the agent in main.ts. A project's own scripts keep Windows' normal lookup.
        NoDefaultCurrentDirectoryInExePath: undefined,
        // Nest loads the agent's .env into process.env. Without this, a project would use DCC's own database.
        DATABASE_URL: undefined,
        CORS_ORIGINS: undefined,
        PORT: launch.port?.toString(),
        ...(launch.kind === 'TEST' ? { CI: 'true' } : {}),
      },
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    };

    const child = plan.useShell
      ? spawn([plan.file, ...plan.args].join(' '), {
          ...spawnOptions,
          shell: true,
        })
      : spawn(plan.file, plan.args, spawnOptions);

    const server: TManagedDevServer = {
      id,
      kind: launch.kind,
      projectId: launch.projectId,
      projectName: launch.projectName,
      workflow: launch.workflow,
      workspacePath: launch.workspacePath,
      script: plan.script,
      command: plan.command,
      packageManager: plan.packageManager,
      port: launch.port ?? null,
      url: null,
      pid: child.pid ?? null,
      status: 'STARTING',
      startedAt: new Date(),
      stoppedAt: null,
      exitCode: null,
      error: null,
      ...createLogBuffer(previous),
      cwd: launch.cwd,
      process: child,
    };

    const firstSeq = server.nextSeq;

    this.removeFinishedRuns(server);
    this.servers.set(id, server);

    const onOutput = (stream: TLogStream, chunk: string) => {
      const logs = appendOutput(server, stream, chunk);

      this.publishLogs(server, logs);

      if (server.url || server.kind === 'TEST') return;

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
      server.exitCode = code;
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

  async stop(serverId: string): Promise<TDevServer> {
    const server = this.getServer(serverId);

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

        if (!hasExited(server.process)) signalProcessGroup(pid, 'SIGKILL');
      }
    }

    await this.waitForExit(server.process, 1000);

    if (hasExited(server.process)) {
      server.status = 'STOPPED';
      server.stoppedAt ??= new Date();
    }

    return this.toResponse(server);
  }

  async remove(serverId: string): Promise<void> {
    await this.stop(serverId);
    this.servers.delete(serverId);
  }

  async restart(serverId: string): Promise<TDevServer> {
    const previous = this.getServer(serverId);
    const { projectId, workflow, workspacePath, script, command, port } =
      previous;

    const stopped = await this.stop(serverId);

    if (!isFinished(stopped)) {
      throw new ConflictException("Couldn't stop the development server");
    }

    const launch =
      projectId === null
        ? await this.planFolderLaunch(previous.cwd, command ?? '', workflow)
        : await this.planProjectLaunch(
            projectId,
            {
              workspacePath,
              ...(script ? { script } : { command: command ?? '' }),
              port: port ?? undefined,
            },
            workflow,
            previous.kind,
          );

    return this.spawnServer(launch, previous);
  }

  private async planScript(
    project: TProject,
    projectPath: string,
    workspacePath: string,
    options: TStartDevServerPayload,
  ): Promise<TRunPlan> {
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

    return {
      script: options.script,
      command: null,
      packageManager,
      file: packageManager,
      args: buildRunArgs(
        packageManager,
        options.script,
        scriptCommand,
        options.port,
      ),
      useShell: process.platform === 'win32',
    };
  }

  private publishLogs(server: TManagedDevServer, logs: TDevServerLog[]): void {
    const isCurrentRun = this.servers.get(server.id) === server;

    if (logs.length > 0 && isCurrentRun) {
      this.logsAppended.next({ serverId: server.id, logs });
    }
  }

  private async ensurePortAvailable(port: number): Promise<void> {
    const owner = this.allServers.find(
      (server) => server.port === port && isActive(server),
    );

    if (owner) {
      throw new ConflictException(
        `Port ${port} is already used by ${owner.projectName ?? owner.workflow?.name ?? 'another server'} (${devServerLabel(owner)})`,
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

  private getServer(serverId: string): TManagedDevServer {
    const server = this.servers.get(serverId);

    if (!server) {
      throw new NotFoundException('Development server not found');
    }

    return server;
  }

  private removeFinishedRuns(next: TManagedDevServer): void {
    for (const [id, server] of this.servers) {
      const isSameScript =
        server.kind === next.kind &&
        server.projectId === next.projectId &&
        server.workspacePath === next.workspacePath &&
        server.script === next.script &&
        server.command === next.command;

      if (isSameScript && isFinished(server)) {
        this.servers.delete(id);
      }
    }
  }

  private async waitForExit(child: ChildProcess, timeout: number) {
    if (hasExited(child)) return;

    await once(child, 'exit', { signal: AbortSignal.timeout(timeout) }).catch(
      () => undefined,
    );
  }

  private toResponse(server: TManagedDevServer): TDevServer {
    return {
      id: server.id,
      kind: server.kind,
      projectId: server.projectId,
      projectName: server.projectName,
      workflow: server.workflow,
      workspacePath: server.workspacePath,
      script: server.script,
      command: server.command,
      packageManager: server.packageManager,
      port: server.port,
      url: server.url,
      pid: server.pid,
      status: server.status,
      startedAt: server.startedAt.toISOString(),
      stoppedAt: server.stoppedAt?.toISOString() ?? null,
      exitCode: server.exitCode,
      error: server.error,
    };
  }
}
