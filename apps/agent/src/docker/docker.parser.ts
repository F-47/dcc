import type {
  TDockerPort,
  TDockerService,
  TDockerServiceState,
} from '@deveye/shared';
import { databaseUrl } from './database-url.js';

type TComposeConfig = {
  services?: Record<
    string,
    {
      image?: string;
      build?: unknown;
      ports?: Array<{ target: number; published?: string; protocol?: string }>;
      environment?: Record<string, string | null>;
      profiles?: string[];
    }
  >;
};

type TComposeContainer = {
  Service: string;
  State: string;
  Health?: string;
  Publishers?: Array<{
    TargetPort: number;
    PublishedPort: number;
    Protocol: string;
  }> | null;
};

type TContainerStatus = Pick<TDockerService, 'state' | 'health' | 'ports'>;

const CONTAINER_STATES = new Set<TDockerServiceState>([
  'created',
  'running',
  'paused',
  'restarting',
  'removing',
  'exited',
  'dead',
]);

export function parseComposeConfig(output: string): TDockerService[] {
  const config = JSON.parse(output) as TComposeConfig;

  return Object.entries(config.services ?? {}).map(
    ([name, service]): TDockerService => {
      const image = service.image ?? null;
      const ports = uniquePorts(
        (service.ports ?? []).map((port) => ({
          target: port.target,
          published: toPortNumber(port.published),
          protocol: port.protocol ?? 'tcp',
          takenBy: null,
        })),
      );

      return {
        name,
        image,
        isBuilt: service.build !== undefined,
        state: 'not-created',
        health: null,
        ports,
        profiles: service.profiles ?? [],
        connectionUrl: databaseUrl(image, service.environment ?? {}, ports),
      };
    },
  );
}

// Compose v2.21+ prints one JSON object per line; older versions print one array.
export function parseComposePs(output: string): Map<string, TContainerStatus> {
  const trimmed = output.trim();

  if (!trimmed) return new Map();

  const containers = trimmed.startsWith('[')
    ? (JSON.parse(trimmed) as TComposeContainer[])
    : trimmed.split('\n').map((line) => JSON.parse(line) as TComposeContainer);

  return new Map(
    containers.map((container) => [
      container.Service,
      {
        state: toServiceState(container.State),
        health: container.Health || null,
        ports: uniquePorts(
          (container.Publishers ?? []).map((publisher) => ({
            target: publisher.TargetPort,
            published: publisher.PublishedPort || null,
            protocol: publisher.Protocol,
            takenBy: null,
          })),
        ),
      },
    ]),
  );
}

export function parseDockerPsPorts(output: string): Map<number, string> {
  const owners = new Map<number, string>();

  for (const line of output.trim().split('\n').filter(Boolean)) {
    const [name, ports = '', project = ''] = line.split('\t');
    const owner = project
      ? `container ${name} (project ${project})`
      : `container ${name}`;

    for (const [, first, last] of ports.matchAll(/:(\d+)(?:-(\d+))?->/g)) {
      for (let port = Number(first); port <= Number(last ?? first); port++) {
        owners.set(port, owner);
      }
    }
  }

  return owners;
}

function toServiceState(state: string): TDockerServiceState {
  const normalized = state.toLowerCase() as TDockerServiceState;

  return CONTAINER_STATES.has(normalized) ? normalized : 'dead';
}

function toPortNumber(value: string | undefined): number | null {
  const port = Number(value);

  return Number.isInteger(port) && port > 0 ? port : null;
}

// Docker lists a published port once for IPv4 and once for IPv6.
function uniquePorts(ports: TDockerPort[]): TDockerPort[] {
  const seen = new Set<string>();

  return ports.filter(({ target, published, protocol }) => {
    const key = `${target}:${published}/${protocol}`;

    if (seen.has(key)) return false;
    seen.add(key);

    return true;
  });
}
