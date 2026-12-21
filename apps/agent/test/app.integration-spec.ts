import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor.js';
import { HealthModule } from '../src/health/health.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('Health (integration)', () => {
  let app: INestApplication<App>;
  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({
      imports: [HealthModule],
      configure: (application) =>
        application.useGlobalInterceptors(new TransformInterceptor()),
    });
    app = testApp.app;
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((res) => {
        expect((res.body as { data: { status: string } }).data.status).toBe(
          'ok',
        );
      });
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });
});
