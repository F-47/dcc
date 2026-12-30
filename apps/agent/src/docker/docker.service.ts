import type {
  TDockerEngine,
  TDockerOverview,
  TDockerPort,
  TDockerService,
  TDockerServiceState,
} from '@deveye/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { leadsToNetwork } from '../common/network-links.js';
import { runTool } from '../common/run-tool.js';
import { isIgnoredFolder, walkFolders } from '../common/walk-folders.js';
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

const DOCKER_FOLDERS = ['.', 'docker', '.docker', 'deploy'];

// Dockerfile, Dockerfile.dev and web.Dockerfile, but not Dockerfile.dockerignore.
const DOCKERFILE_NAME =
  /^(?:Dockerfile|Containerfile)(?!\.dockerignore$)(?:\.[\w.-]+)?$|\.(?:Dockerfile|Containerfile)$/i;

const MAX_DOCKER_DEPTH = 3;
const MAX_DOCKER_FOLDERS = 500;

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

    const { composeFile, dockerfiles } = await this.findDockerFiles(path);
    const pendingEnvTemplate = files.has('.env')
      ? null
      : (ENV_TEMPLATES.find((file) => files.has(file)) ?? null);
    const detected = { composeFile, dockerfiles, pendingEnvTemplate };

    if (!composeFile && dockerfiles.length === 0) {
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

  private async findDockerFiles(root: string) {
    const composeFiles: string[] = [];
    const dockerfiles: string[] = [];
    const folders = walkFolders(root, {
      maxDepth: MAX_DOCKER_DEPTH,
      maxFolders: MAX_DOCKER_FOLDERS,
      skip: (name) => name !== '.docker' && isIgnoredFolder(name),
    });

    for await (const { path, relativePath, entries } of folders) {
      const names = entries.filter((e) => !e.isDirectory()).map((e) => e.name);
      const compose = COMPOSE_FILES.find((file) => names.includes(file));

      if (compose && !(await leadsToNetwork(join(path, compose), root))) {
        composeFiles.push(posix.join(relativePath, compose));
      }
      dockerfiles.push(
        ...names
          .filter((name) => DOCKERFILE_NAME.test(name))
          .map((name) => posix.join(relativePath, name)),
      );
    }

    const composeFile =
      DOCKER_FOLDERS.flatMap(
        (folder) =>
          composeFiles.find((file) => posix.dirname(file) === folder) ?? [],
      ).at(0) ??
      composeFiles.at(0) ??
      null;

    return { composeFile, dockerfiles };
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
