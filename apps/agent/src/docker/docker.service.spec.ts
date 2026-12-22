import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runTool } from '../common/run-tool.js';
import type { ProjectsService } from '../projects/projects.service.js';
import { DockerService } from './docker.service.js';

vi.mock(import('../common/run-tool.js'), async (importOriginal) => ({
  ...(await importOriginal()),
  runTool: vi.fn(),
}));

describe('Docker overview', () => {
  const docker = vi.mocked(runTool);
  let directory: string;
  let service: DockerService;

  beforeEach(async () => {
    docker.mockReset();
    directory = await mkdtemp(join(tmpdir(), 'dcc-docker-'));
    service = new DockerService({
      findOne: () => Promise.resolve({ path: directory }),
    } as unknown as ProjectsService);
  });

  afterEach(() => rm(directory, { recursive: true, force: true }));

  it('reports a missing Docker executable and retains setup hints', async () => {
    await writeFile(join(directory, 'compose.yaml'), 'services: {}');
    await writeFile(join(directory, '.env.example'), 'APP_SETTING=example');
    docker.mockRejectedValueOnce(
      Object.assign(new Error('spawn docker ENOENT'), { code: 'ENOENT' }),
    );

    await expect(service.overview(1)).resolves.toEqual({
      composeFile: 'compose.yaml',
      hasDockerfile: false,
      pendingEnvTemplate: '.env.example',
      engine: 'missing',
      configError: null,
      services: [],
    });
    expect(docker).toHaveBeenCalledExactlyOnceWith(
      'docker',
      ['version', '--format', '{{.Server.Version}}'],
      expect.any(Object),
    );
  });

  it('reports a locally occupied TCP port while the Docker daemon is stopped', async () => {
    const listener = createServer();
    try {
      const ready = once(listener, 'listening');
      listener.listen(0, '127.0.0.1');
      await ready;
      const { port } = listener.address() as AddressInfo;
      const config = JSON.stringify({
        services: {
          app: {
            image: 'nginx:alpine',
            ports: [{ target: 80, published: String(port) }],
          },
        },
      });
      await writeFile(join(directory, 'compose.yaml'), config);
      docker
        .mockRejectedValueOnce(
          Object.assign(new Error('Cannot connect to the Docker daemon'), {
            code: 1,
          }),
        )
        .mockResolvedValueOnce(config);

      await expect(service.overview(1)).resolves.toMatchObject({
        engine: 'stopped',
        configError: null,
        services: [
          {
            name: 'app',
            state: 'not-created',
            ports: [
              { target: 80, published: port, takenBy: 'another program' },
            ],
          },
        ],
      });
      expect(docker).toHaveBeenCalledTimes(2);
    } finally {
      if (listener.listening) {
        await new Promise<void>((resolve, reject) => {
          listener.close((error) => (error ? reject(error) : resolve()));
        });
      }
    }
  });

  it('combines Compose config, live status, and the owning container for a conflicting port', async () => {
    const composeDirectory = join(directory, 'deploy');
    await mkdir(composeDirectory);
    const config = JSON.stringify({
      services: {
        db: {
          image: 'docker.io/library/postgres:17',
          environment: { POSTGRES_PASSWORD: 'example@pass/word' },
          ports: [{ target: 5432, published: '15432' }],
        },
        preview: {
          image: 'nginx:alpine',
          ports: [{ target: 80, published: '18080' }],
          profiles: ['preview'],
        },
      },
    });
    await writeFile(join(composeDirectory, 'compose.yaml'), config);
    const publisher = {
      TargetPort: 5432,
      PublishedPort: 15432,
      Protocol: 'tcp',
    };
    docker
      .mockResolvedValueOnce('27.5.1\n')
      .mockResolvedValueOnce(config)
      .mockResolvedValueOnce(
        [
          JSON.stringify({
            Service: 'db',
            State: 'running',
            Health: 'healthy',
            Publishers: [
              { ...publisher, URL: '0.0.0.0' },
              { ...publisher, URL: '::' },
            ],
          }),
          JSON.stringify({
            Service: 'preview',
            State: 'exited',
            Publishers: null,
          }),
        ].join('\n'),
      )
      .mockResolvedValueOnce(
        'other-web\t0.0.0.0:18080->80/tcp, [::]:18080->80/tcp\tother\n',
      );

    await expect(service.overview(1)).resolves.toMatchObject({
      composeFile: 'deploy/compose.yaml',
      engine: 'running',
      configError: null,
      services: [
        {
          name: 'db',
          state: 'running',
          health: 'healthy',
          ports: [{ target: 5432, published: 15432, takenBy: null }],
          connectionUrl:
            'postgresql://postgres:example%40pass%2Fword@localhost:15432/postgres',
        },
        {
          name: 'preview',
          state: 'exited',
          profiles: ['preview'],
          ports: [
            {
              target: 80,
              published: 18080,
              takenBy: 'container other-web (project other)',
            },
          ],
        },
      ],
    });
    expect(docker).toHaveBeenNthCalledWith(
      2,
      'docker',
      ['compose', '--profile', '*', 'config', '--format', 'json'],
      expect.objectContaining({ cwd: composeDirectory }),
    );
  });

  it('returns the Compose diagnostic without querying container state after invalid config', async () => {
    await writeFile(
      join(directory, 'compose.yaml'),
      'services:\n  web:\n    ports: ["8080:80"]\n',
    );
    docker.mockResolvedValueOnce('27.5.1\n').mockRejectedValueOnce(
      Object.assign(new Error('docker compose config failed'), {
        code: 1,
        stderr:
          'time="2026-01-01T00:00:00Z" level=warning msg="ignored field"\nservice "web" has neither an image nor a build context specified: invalid compose project\n',
      }),
    );

    await expect(service.overview(1)).resolves.toMatchObject({
      engine: 'running',
      configError:
        'service "web" has neither an image nor a build context specified: invalid compose project',
      services: [],
    });
    expect(docker).toHaveBeenCalledTimes(2);
  });
});
