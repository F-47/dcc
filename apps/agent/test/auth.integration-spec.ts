import { Logger, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AuthGuard } from '../src/auth/auth.guard.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Authentication (integration)', () => {
  let app: INestApplication<App> | undefined;
  let testApp: TIntegrationApp | undefined;
  let pairingCode: string | undefined;

  beforeEach(async () => {
    const log = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        if (typeof message === 'string') {
          pairingCode =
            /^dcc pairing code: (\d{6})$/.exec(message)?.[1] ?? pairingCode;
        }
      });
    try {
      testApp = await createIntegrationApp({
        imports: [AuthModule],
        providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
      });
      app = testApp.app;
    } finally {
      log.mockRestore();
    }
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
    app = undefined;
    pairingCode = undefined;
  });

  it('requires a token and accepts one obtained by pairing', async () => {
    await request(app!.getHttpServer()).get('/api/auth/me').expect(401);

    expect(pairingCode).toMatch(/^\d{6}$/);
    const paired = await request(app!.getHttpServer())
      .post('/api/auth/pair')
      .send({ code: pairingCode })
      .expect(201);
    const { token } = paired.body as { token: string };
    expect(token).toEqual(expect.any(String));

    const authenticated = await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(authenticated.body).toMatchObject({
      id: expect.any(String) as string,
    });
  });

  it('rejects an incorrect pairing code and prevents a valid code from being reused', async () => {
    expect(pairingCode).toMatch(/^\d{6}$/);
    const wrongCode = pairingCode === '100000' ? '100001' : '100000';
    await request(app!.getHttpServer())
      .post('/api/auth/pair')
      .send({ code: wrongCode })
      .expect(401);
    expect(await app!.get(PrismaService).agentSession.count()).toBe(0);

    await request(app!.getHttpServer())
      .post('/api/auth/pair')
      .send({ code: pairingCode })
      .expect(201);
    await request(app!.getHttpServer())
      .post('/api/auth/pair')
      .send({ code: pairingCode })
      .expect(401);
    expect(await app!.get(PrismaService).agentSession.count()).toBe(1);
  });

  it('invalidates a session after logout', async () => {
    const paired = await request(app!.getHttpServer())
      .post('/api/auth/pair')
      .send({ code: pairingCode })
      .expect(201);
    const { token } = paired.body as { token: string };
    const authorization = `Bearer ${token}`;
    await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', authorization)
      .expect(200);
    await request(app!.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', authorization)
      .expect(200);
    await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', authorization)
      .expect(401);
    expect(await app!.get(PrismaService).agentSession.count()).toBe(0);
  });

  it('rejects and removes an expired session', async () => {
    const paired = await request(app!.getHttpServer())
      .post('/api/auth/pair')
      .send({ code: pairingCode })
      .expect(201);
    const { token } = paired.body as { token: string };
    await app!
      .get(PrismaService)
      .agentSession.updateMany({ data: { expiresAt: new Date(0) } });

    await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
    expect(await app!.get(PrismaService).agentSession.count()).toBe(0);
  });
});
