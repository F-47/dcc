import { Logger, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { createHash } from 'node:crypto';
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
            /^DevEye pairing code: (\d{6})$/.exec(message)?.[1] ?? pairingCode;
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
    const saved = await app!.get(PrismaService).agentSession.findMany();
    expect(saved.map(({ tokenHash }) => tokenHash)).toEqual([
      createHash('sha256').update(token).digest('hex'),
    ]);

    await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Basic ${token}`)
      .expect(401);

    const authenticated = await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(authenticated.body).toEqual({
      id: saved[0].id,
      createdAt: saved[0].createdAt.toISOString(),
      expiresAt: saved[0].expiresAt.toISOString(),
    });
  });

  it('rejects malformed pairing requests without consuming a valid code', async () => {
    const http = request(app!.getHttpServer());

    await http.post('/api/auth/pair').send({ code: '12345' }).expect(400);
    await http
      .post('/api/auth/pair')
      .send({ code: pairingCode, extra: true })
      .expect(400);
    expect(await app!.get(PrismaService).agentSession.count()).toBe(0);

    await http.post('/api/auth/pair').send({ code: pairingCode }).expect(201);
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

  it('logs out only the requesting session', async () => {
    const prisma = app!.get(PrismaService);
    const otherToken = 'another-client-session-token';
    const otherSession = await prisma.agentSession.create({
      data: {
        tokenHash: createHash('sha256').update(otherToken).digest('hex'),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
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
    const remaining = await request(app!.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);
    expect(remaining.body).toMatchObject({ id: otherSession.id });
    expect(await prisma.agentSession.count()).toBe(1);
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
