import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestDatabase } from './helpers/test-database.js';

describe('Agent application startup (integration)', () => {
  let app: INestApplication<App> | undefined;
  let directory: string;
  let pairingCode = '';
  let host: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'deveye-startup-test-'));
    const databaseUrl = createTestDatabase(directory);
    vi.stubEnv('DATABASE_URL', databaseUrl);
    const log = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        if (typeof message === 'string')
          pairingCode =
            /^DevEye pairing code: (\d{6})$/.exec(message)?.[1] ?? pairingCode;
      });
    try {
      const { AppModule } = await import('../src/app.module.js');
      const module = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = module.createNestApplication<INestApplication<App>>();
      app.setGlobalPrefix('api');
      host = `127.0.0.1:${app.get(ConfigService).getOrThrow<number>('port')}`;
      await app.init();
    } finally {
      log.mockRestore();
    }
  });

  afterEach(async () => {
    try {
      await app?.close();
    } finally {
      app = undefined;
      vi.unstubAllEnvs();
      if (directory) await rm(directory, { recursive: true, force: true });
    }
  });

  it('checks the local host and protects project routes after pairing', async () => {
    const server = app!.getHttpServer();
    const health = await request(server)
      .get('/api/health')
      .set('Host', host)
      .expect(200);
    expect(health.body).toMatchObject({
      statusCode: 200,
      data: { status: 'ok' },
    });
    await request(server)
      .get('/api/health')
      .set('Host', 'example.invalid')
      .expect(403);
    await request(server).get('/api/projects').set('Host', host).expect(401);

    expect(pairingCode).toMatch(/^\d{6}$/);
    const paired = await request(server)
      .post('/api/auth/pair')
      .set('Host', host)
      .send({ code: pairingCode })
      .expect(201);
    const { data } = paired.body as { data: { token: string } };
    const projects = await request(server)
      .get('/api/projects')
      .set('Host', host)
      .set('Authorization', `Bearer ${data.token}`)
      .expect(200);
    expect(projects.body).toMatchObject({
      statusCode: 200,
      data: { items: [], pagination: { total: 0 } },
    });
  });
});
