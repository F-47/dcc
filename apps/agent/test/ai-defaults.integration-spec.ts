import request from 'supertest';
import { AiToolsModule } from '../src/ai-tools/ai-tools.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

describe('AI defaults (integration)', () => {
  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [AiToolsModule] });
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('saves, replaces, and clears a task default without changing other tasks', async () => {
    const { app } = testApp!;
    const initial = await request(app.getHttpServer())
      .get('/api/ai/defaults')
      .expect(200);
    expect(initial.body).toEqual({
      general: null,
      summary: null,
      todos: null,
      tests: null,
    });

    await request(app.getHttpServer())
      .put('/api/ai/defaults/summary')
      .send({ tool: 'claude-code', model: 'sonnet' })
      .expect(200);
    await request(app.getHttpServer())
      .put('/api/ai/defaults/todos')
      .send({ tool: 'codex', model: null })
      .expect(200);
    await request(app.getHttpServer())
      .put('/api/ai/defaults/summary')
      .send({ tool: 'opencode', model: 'provider/model' })
      .expect(200);

    const saved = await request(app.getHttpServer())
      .get('/api/ai/defaults')
      .expect(200);
    expect(saved.body).toEqual({
      general: null,
      summary: { tool: 'opencode', model: 'provider/model' },
      todos: { tool: 'codex', model: null },
      tests: null,
    });
    expect(await app.get(PrismaService).aiDefault.count()).toBe(2);
    await request(app.getHttpServer())
      .delete('/api/ai/defaults/summary')
      .expect(200);
    const cleared = await request(app.getHttpServer())
      .get('/api/ai/defaults')
      .expect(200);
    expect(cleared.body).toEqual({
      general: null,
      summary: null,
      todos: { tool: 'codex', model: null },
      tests: null,
    });
  });

  it('rejects unknown tasks and invalid choices without changing saved defaults', async () => {
    const { app } = testApp!;
    await request(app.getHttpServer())
      .put('/api/ai/defaults/summary')
      .send({ tool: 'codex', model: null })
      .expect(200);
    await request(app.getHttpServer())
      .put('/api/ai/defaults/unknown')
      .send({ tool: 'codex', model: null })
      .expect(400);
    await request(app.getHttpServer())
      .put('/api/ai/defaults/summary')
      .send({ tool: 'unknown', model: null })
      .expect(400);
    await request(app.getHttpServer())
      .put('/api/ai/defaults/summary')
      .send({ tool: 'codex', model: 'bad model name' })
      .expect(400);
    const saved = await request(app.getHttpServer())
      .get('/api/ai/defaults')
      .expect(200);
    expect(saved.body).toMatchObject({
      summary: { tool: 'codex', model: null },
    });
    expect(await app.get(PrismaService).aiDefault.count()).toBe(1);
  });
});
