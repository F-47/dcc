import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import type { TDevServer, TStartDevServerPayload } from '@dcc/shared';
import { PackageManagerDetector } from '../project-metadata/detectors/package-manager.detector.js';
import { ProjectsService } from '../projects.service.js';

const execFileAsync = promisify(execFile);

type TManagedDevServer = Omit<TDevServer, 'startedAt' | 'stoppedAt'> & {
  startedAt: Date;
  stoppedAt: Date | null;
  process: ChildProcess;
};

type TPackageJson = {
  scripts?: Record<string, string>;
  packageManager?: string;
};

@Injectable()
export class DevServersService {
  private readonly servers = new Map<string, TManagedDevServer>();

  constructor(
    private readonly projectsService: ProjectsService,
    private readonly packageManagerDetector: PackageManagerDetector,
  ) {}

  findAll(): TDevServer[] {
    return [...this.servers.values()].map((server) => this.toResponse(server));
  }

  findAllByProject(projectId: number): TDevServer[] {
    return [...this.servers.values()]
      .filter((server) => server.projectId === projectId)
      .map((server) => this.toResponse(server));
  }

  findOne(serverId: string): TDevServer {
    const server = this.servers.get(serverId);

    if (!server) {
      throw new NotFoundException('Development server not found');
    }

    return this.toResponse(server);
  }

  async start(
    projectId: number,
    options: TStartDevServerPayload,
  ): Promise<TDevServer> {
    const project = await this.projectsService.findOne(projectId);
    const projectPath = resolve(project.path);

    // Resolve the selected workspace inside the project directory.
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

    const workspacePackageJsonPath = join(workspacePath, 'package.json');

    let workspacePackageJson: TPackageJson;

    try {
      const content = await readFile(workspacePackageJsonPath, 'utf8');
      workspacePackageJson = JSON.parse(content) as TPackageJson;
    } catch {
      throw new BadRequestException(
        'Could not read package.json from the selected workspace',
      );
    }

    const scriptCommand = workspacePackageJson.scripts?.[options.script];

    if (!scriptCommand) {
      throw new BadRequestException(
        `Script "${options.script}" does not exist in the selected workspace`,
      );
    }

    if (
      options.port !== undefined &&
      (!Number.isInteger(options.port) ||
        options.port < 1 ||
        options.port > 65535)
    ) {
      throw new BadRequestException('Port must be between 1 and 65535');
    }

    // Detect the package manager from the project root.
    let rootPackageJson: TPackageJson;

    try {
      const content = await readFile(join(projectPath, 'package.json'), 'utf8');
      rootPackageJson = JSON.parse(content) as TPackageJson;
    } catch {
      throw new BadRequestException(
        'Could not read package.json from the project directory',
      );
    }

    let rootFiles: Set<string>;

    try {
      rootFiles = new Set(await readdir(projectPath));
    } catch {
      throw new BadRequestException(
        'Could not read files from the project directory',
      );
    }

    const packageManager = this.packageManagerDetector.detect(
      rootPackageJson,
      rootFiles,
    );

    if (!packageManager) {
      throw new BadRequestException(
        'Unable to detect the project package manager',
      );
    }

    const id = randomUUID();

    const child = spawn(packageManager, ['run', options.script], {
      cwd: workspacePath,
      env: {
        ...process.env,
        ...(options.port !== undefined ? { PORT: String(options.port) } : {}),
      },
      shell: process.platform === 'win32',
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    // Drain output streams to prevent the child process from blocking.
    // These can later be connected to a server logs feature.
    child.stdout?.on('data', () => {});
    child.stderr?.on('data', () => {});

    const server: TManagedDevServer = {
      id,
      projectId,
      projectName: project.name,
      workspacePath: options.workspacePath,
      script: options.script,
      packageManager,
      port: options.port ?? null,
      pid: child.pid ?? null,
      status: 'STARTING',
      startedAt: new Date(),
      stoppedAt: null,
      error: null,
      process: child,
    };

    this.servers.set(id, server);

    child.once('spawn', () => {
      // Avoid overwriting a stop request made immediately after starting.
      if (server.status === 'STARTING') {
        server.status = 'RUNNING';
      }
    });

    child.once('error', (error) => {
      server.status = 'CRASHED';
      server.error = error.message;
      server.stoppedAt = new Date();
    });

    child.once('exit', (code, signal) => {
      if (server.status === 'STOPPING') {
        server.status = 'STOPPED';
      } else if (code !== 0) {
        server.status = 'CRASHED';
        server.error = `Process exited with ${code !== null ? `code ${code}` : `signal ${signal}`}`;
      } else {
        server.status = 'STOPPED';
      }

      server.stoppedAt = new Date();
    });

    return this.toResponse(server);
  }

  async stop(serverId: string): Promise<TDevServer> {
    const server = this.servers.get(serverId);

    if (!server) {
      throw new NotFoundException('Development server not found');
    }

    if (server.status === 'STOPPED' || server.status === 'CRASHED') {
      return this.toResponse(server);
    }

    server.status = 'STOPPING';

    const pid = server.pid;

    if (pid) {
      if (process.platform === 'win32') {
        try {
          await execFileAsync('taskkill', ['/PID', String(pid), '/T', '/F']);
        } catch {
          // The process might have already exited.
        }
      } else {
        try {
          process.kill(-pid, 'SIGTERM');
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
            throw error;
          }
        }

        await this.waitForExit(server.process, 5000);

        if (
          server.process.exitCode === null &&
          server.process.signalCode === null
        ) {
          try {
            process.kill(-pid, 'SIGKILL');
          } catch {
            // The process might have already exited.
          }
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

  async restart(serverId: string): Promise<TDevServer> {
    const server = this.servers.get(serverId);

    if (!server) {
      throw new NotFoundException('Development server not found');
    }

    const { projectId, workspacePath, script, port } = server;

    await this.stop(serverId);

    this.servers.delete(serverId);

    return this.start(projectId, {
      workspacePath,
      script,
      port: port ?? undefined,
    });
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
      pid: server.pid,
      status: server.status,
      startedAt: server.startedAt.toISOString(),
      stoppedAt: server.stoppedAt?.toISOString() ?? null,
      error: server.error,
    };
  }
}
