import type {
  TDockerEngine,
  TDockerOverview,
  TDockerService,
} from '@dcc/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
import { runTool } from '../common/run-tool.js';
import { ProjectsService } from '../projects/projects.service.js';
import { parseComposeConfig, parseComposePs } from './docker.parser.js';

const COMPOSE_FILES = [
  'compose.yaml',
  'compose.yml',
  'docker-compose.yaml',
  'docker-compose.yml',
];

const DOCKER_TIMEOUT = 10_000;

@Injectable()
export class DockerService {
  constructor(private readonly projectsService: ProjectsService) {}

  async overview(projectId: number): Promise<TDockerOverview> {
    const { path } = await this.projectsService.findOne(projectId);
    const files = await this.listFiles(path);

    const composeFile = COMPOSE_FILES.find((file) => files.has(file)) ?? null;
    const hasDockerfile = files.has('Dockerfile');
    const detected = { composeFile, hasDockerfile };

    if (!composeFile && !hasDockerfile) {
      return { ...detected, engine: null, configError: null, services: [] };
    }

    const engine = await this.readEngine();

    if (!composeFile || engine === 'missing') {
      return { ...detected, engine, configError: null, services: [] };
    }

    let services: TDockerService[];

    try {
      services = parseComposeConfig(
        await this.compose(['config', '--format', 'json'], path),
      );
    } catch (error) {
      return {
        ...detected,
        engine,
        configError: describeDockerError(error),
        services: [],
      };
    }

    return {
      ...detected,
      engine,
      configError: null,
      services:
        engine === 'running'
          ? await this.withContainerStatus(services, path)
          : services,
    };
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

function describeDockerError(error: unknown): string {
  const { stderr } = (error ?? {}) as { stderr?: unknown };
  const lastLine =
    typeof stderr === 'string'
      ? stderr.trim().split('\n').filter(Boolean).at(-1)
      : undefined;

  return lastLine ?? 'Docker could not read the compose file.';
}
