import type {
  TDockerEngine,
  TDockerOverview,
  TDockerPort,
  TDockerService,
  TDockerServiceState,
} from '@dcc/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { leadsToNetwork } from '../common/network-links.js';
import { runTool } from '../common/run-tool.js';
import { isPortInUse } from '../dev-servers/port.js';
import { ProjectsService } from '../projects/projects.service.js';
import {
  parseComposeConfig,
  parseComposePs,
  parseDockerPsPorts,
} from './docker.parser.js';

const COMPOSE_FILES = [
  'compose.yaml',
  'compose.yml',
  'docker-compose.yaml',
  'docker-compose.yml',
];

const DOCKER_FOLDERS = ['', 'docker', '.docker', 'deploy'];

const DOCKERFILES = ['Dockerfile', 'Containerfile'];

const ENV_TEMPLATES = ['.env.example', '.env.sample', '.env.template'];

const DOCKER_TIMEOUT = 10_000;

const PORT_HOLDING_STATES = new Set<TDockerServiceState>([
  'running',
  'paused',
  'restarting',
]);

@Injectable()
export class DockerService {
  constructor(private readonly projectsService: ProjectsService) {}

  async overview(projectId: number): Promise<TDockerOverview> {
    const { path } = await this.projectsService.findOne(projectId);
    const files = await this.listFiles(path);

    const { composeFile, hasDockerfile } = await this.findDockerFiles(
      path,
      files,
    );
    const pendingEnvTemplate = files.has('.env')
      ? null
      : (ENV_TEMPLATES.find((file) => files.has(file)) ?? null);
    const detected = { composeFile, hasDockerfile, pendingEnvTemplate };

    if (!composeFile && !hasDockerfile) {
      return { ...detected, engine: null, configError: null, services: [] };
    }

    const engine = await this.readEngine();

    if (!composeFile || engine === 'missing') {
      return { ...detected, engine, configError: null, services: [] };
    }

    const composeDirectory = join(path, posix.dirname(composeFile));
    let services: TDockerService[];

    try {
      services = parseComposeConfig(
        await this.compose(
          ['--profile', '*', 'config', '--format', 'json'],
          composeDirectory,
        ),
      );
    } catch (error) {
      return {
        ...detected,
        engine,
        configError: describeDockerError(error),
        services: [],
      };
    }

    if (engine === 'running') {
      services = await this.withContainerStatus(services, composeDirectory);
    }

    return {
      ...detected,
      engine,
      configError: null,
      services: await this.withPortOwners(services, engine),
    };
  }

  private async withPortOwners(
    services: TDockerService[],
    engine: TDockerEngine,
  ): Promise<TDockerService[]> {
    const waiting = services.filter(
      (service) => !PORT_HOLDING_STATES.has(service.state),
    );

    if (!waiting.some((service) => service.ports.some(isHostTcpPort))) {
      return services;
    }

    const containerOwners =
      engine === 'running'
        ? await this.readContainerPortOwners()
        : new Map<number, string>();

    const findOwner = async (port: TDockerPort) => {
      if (!isHostTcpPort(port)) return null;

      return (
        containerOwners.get(port.published) ??
        ((await isPortInUse(port.published)) ? 'another program' : null)
      );
    };

    return Promise.all(
      services.map(async (service) =>
        PORT_HOLDING_STATES.has(service.state)
          ? service
          : {
              ...service,
              ports: await Promise.all(
                service.ports.map(async (port) => ({
                  ...port,
                  takenBy: await findOwner(port),
                })),
              ),
            },
      ),
    );
  }

  private async readContainerPortOwners(): Promise<Map<number, string>> {
    try {
      return parseDockerPsPorts(
        await runTool(
          'docker',
          [
            'ps',
            '--format',
            '{{.Names}}\t{{.Ports}}\t{{.Label "com.docker.compose.project"}}',
          ],
          { timeout: DOCKER_TIMEOUT },
        ),
      );
    } catch {
      return new Map();
    }
  }

  private async withContainerStatus(
    services: TDockerService[],
    path: string,
  ): Promise<TDockerService[]> {
    const statuses = parseComposePs(
      await this.compose(['ps', '--all', '--format', 'json'], path),
    );

    return services.map((service) => {
      const status = statuses.get(service.name);

      if (!status) return service;

      return {
        ...service,
        ...status,
        ports: status.ports.length > 0 ? status.ports : service.ports,
      };
    });
  }

  private async readEngine(): Promise<TDockerEngine> {
    try {
      await runTool('docker', ['version', '--format', '{{.Server.Version}}'], {
        timeout: DOCKER_TIMEOUT,
      });

      return 'running';
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'ENOENT'
        ? 'missing'
        : 'stopped';
    }
  }

  private compose(args: string[], cwd: string): Promise<string> {
    return runTool('docker', ['compose', ...args], {
      cwd,
      timeout: DOCKER_TIMEOUT,
    });
  }

  private async findDockerFiles(path: string, rootFiles: Set<string>) {
    let composeFile: string | null = null;
    let hasDockerfile = false;

    for (const folder of DOCKER_FOLDERS) {
      const files = folder
        ? await this.listDockerFolder(path, folder)
        : rootFiles;
      const compose = COMPOSE_FILES.find((file) => files.has(file));

      if (
        compose &&
        !(await leadsToNetwork(join(path, folder, compose), path))
      ) {
        composeFile ??= posix.join(folder, compose);
      }
      hasDockerfile ||= DOCKERFILES.some((file) => files.has(file));
    }

    return { composeFile, hasDockerfile };
  }

  private async listDockerFolder(
    path: string,
    folder: string,
  ): Promise<Set<string>> {
    const location = join(path, folder);
    if (await leadsToNetwork(location, path)) return new Set();

    return new Set(await readdir(location).catch(() => []));
  }

  private async listFiles(path: string): Promise<Set<string>> {
    try {
      return new Set(await readdir(path));
    } catch {
      throw new NotFoundException(
        'The project directory does not exist or cannot be accessed.',
      );
    }
  }
}

function isHostTcpPort(
  port: TDockerPort,
): port is TDockerPort & { published: number } {
  return port.published !== null && port.protocol === 'tcp';
}

function describeDockerError(error: unknown): string {
  const { stderr } = (error ?? {}) as { stderr?: unknown };
  const lastLine =
    typeof stderr === 'string'
      ? stderr.trim().split('\n').filter(Boolean).at(-1)
      : undefined;

  return lastLine ?? 'Docker could not read the compose file.';
}
