import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { AiToolsModule } from '../src/ai-tools/ai-tools.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

const fixture = vi.hoisted(() => ({ historyFile: '' }));

vi.mock(
  '../src/ai-tools/history/claude/skill-uses.js',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../src/ai-tools/history/claude/skill-uses.js')
    >()),
    listClaudeHistoryFiles: () => Promise.resolve([fixture.historyFile]),
  }),
);
vi.mock('../src/ai-tools/history/codex/tokens.js', () => ({
  readCodexTokens: () => Promise.resolve({ records: [], firstAt: null }),
}));
vi.mock('../src/ai-tools/history/claude/plan.js', () => ({
  readClaudePlan: () => Promise.resolve(null),
}));
vi.mock('../src/ai-tools/history/codex/plan.js', () => ({
  readCodexPlan: () => Promise.resolve(null),
}));
vi.mock('../src/ai-tools/history/opencode/database.js', () => ({
  OpencodeCache: class {
    read() {
      return Promise.resolve(null);
    }
    clear() {}
  },
}));

describe('AI usage (integration)', () => {
  let testApp: TIntegrationApp | undefined;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [AiToolsModule] });
    fixture.historyFile = join(testApp.directory, 'history.jsonl');
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
    fixture.historyFile = '';
  });

  it('counts each reply once and filters usage by project folder', async () => {
    const { app, directory } = testApp!;
    const projectPath = join(directory, 'project');
    const otherPath = join(directory, 'other');
    await mkdir(projectPath);
    await mkdir(otherPath);
    const project = await request(app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: projectPath })
      .expect(201);
    const { id } = project.body as { id: number };
    const record = (
      cwd: string,
      sessionId: string,
      messageId: string,
      input: number,
    ) => ({
      type: 'assistant',
      timestamp: new Date().toISOString(),
      cwd,
      sessionId,
      requestId: `request-${messageId}`,
      message: {
        id: messageId,
        model: 'example-model',
        usage: {
          input_tokens: input,
          output_tokens: 5,
          cache_read_input_tokens: 2,
          cache_creation_input_tokens: 3,
        },
      },
    });
    const first = record(projectPath, 'project-session', 'one', 10);
    const other = record(otherPath, 'other-session', 'two', 100);
    await writeFile(
      fixture.historyFile,
      [first, first, other].map((line) => JSON.stringify(line)).join('\n') +
        '\n',
    );

    const projectUsage = await request(app.getHttpServer())
      .get(`/api/projects/${id}/ai/tools/usage`)
      .query({ days: 30 })
      .expect(200);
    const projectTools = (
      projectUsage.body as {
        tools: { tool: string; totalTokens: number; sessions: number }[];
      }
    ).tools;
    expect(
      projectTools.find((tool) => tool.tool === 'claude-code'),
    ).toMatchObject({ totalTokens: 20, sessions: 1 });
    const allUsage = await request(app.getHttpServer())
      .get('/api/ai/tools/usage')
      .query({ days: 30 })
      .expect(200);
    const allTools = (
      allUsage.body as {
        tools: { tool: string; totalTokens: number; sessions: number }[];
      }
    ).tools;
    expect(allTools.find((tool) => tool.tool === 'claude-code')).toMatchObject({
      totalTokens: 130,
      sessions: 2,
    });
  });
});
