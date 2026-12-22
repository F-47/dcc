import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import request from 'supertest';
import { AiToolsModule } from '../src/ai-tools/ai-tools.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './helpers/integration-app.js';

const fixture = vi.hoisted(() => ({ root: '' }));

vi.mock(
  '../src/ai-tools/config-files/config-file.js',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../src/ai-tools/config-files/config-file.js')
      >();
    return {
      ...actual,
      readConfigFile: (path: string, parse: (text: string) => unknown) => {
        const inside = relative(fixture.root, path);
        return fixture.root &&
          inside !== '..' &&
          !inside.startsWith(`..${sep}`) &&
          !isAbsolute(inside)
          ? actual.readConfigFile(path, parse)
          : Promise.resolve({ data: null, unreadable: false });
      },
    };
  },
);

vi.mock(
  '../src/ai-tools/permissions/codex-rules.js',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../src/ai-tools/permissions/codex-rules.js')
      >();
    return {
      ...actual,
      readCodexRules: (path: string) => {
        const inside = relative(fixture.root, path);
        return fixture.root &&
          inside !== '..' &&
          !inside.startsWith(`..${sep}`) &&
          !isAbsolute(inside)
          ? actual.readCodexRules(path)
          : Promise.resolve([]);
      },
    };
  },
);

describe('Project AI configuration (integration)', () => {
  let testApp: TIntegrationApp | undefined;
  let projectPath: string;
  let projectId: number;

  beforeEach(async () => {
    testApp = await createIntegrationApp({ imports: [AiToolsModule] });
    fixture.root = testApp.directory;
    projectPath = join(testApp.directory, 'project');
    await mkdir(projectPath);
    const created = await request(testApp.app.getHttpServer())
      .post('/api/projects')
      .send({ name: 'Project', path: projectPath })
      .expect(201);
    projectId = (created.body as { id: number }).id;
  });

  afterEach(async () => {
    fixture.root = '';
    await testApp?.close();
    testApp = undefined;
  });

  it('reads project skills and moves a removed skill to the project trash', async () => {
    const { app } = testApp!;
    const skillPath = join(projectPath, '.claude', 'skills', 'review');
    await mkdir(skillPath, { recursive: true });
    const content =
      '---\nname: review\ndescription: Review changes\n---\n\nReview the project.\n';
    await writeFile(join(skillPath, 'SKILL.md'), content);
    await writeFile(join(projectPath, 'AGENTS.md'), 'Project instructions');

    const overview = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai`)
      .expect(200);
    expect(overview.body).toMatchObject({
      instructionFiles: ['AGENTS.md'],
      skills: [
        {
          name: 'review',
          description: 'Review changes',
          scope: 'project',
          tools: ['claude-code', 'opencode'],
        },
      ],
    });
    const { skills } = overview.body as { skills: { id: string }[] };
    const detail = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai/skills/${skills[0].id}`)
      .expect(200);
    expect(detail.body).toMatchObject({ name: 'review', content });
    const removed = await request(app.getHttpServer())
      .delete(`/api/projects/${projectId}/ai/skills/${skills[0].id}`)
      .expect(200);
    const { trashedTo } = removed.body as { trashedTo: string };
    expect(await readFile(join(trashedTo, 'SKILL.md'), 'utf8')).toBe(content);
    const after = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai`)
      .expect(200);
    expect(after.body).toMatchObject({ skills: [] });
    await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai/skills/${skills[0].id}`)
      .expect(404);
  });

  it('reads project permission rules and reports malformed project configuration', async () => {
    const { app } = testApp!;
    const claudePath = join(projectPath, '.claude', 'settings.json');
    const opencodePath = join(projectPath, 'opencode.json');
    await mkdir(join(projectPath, '.claude'));
    await writeFile(
      claudePath,
      JSON.stringify({ permissions: { deny: ['Bash(rm *)'] } }),
    );
    await writeFile(
      opencodePath,
      JSON.stringify({
        permissions: [{ action: 'edit', resource: 'src/*', effect: 'ask' }],
      }),
    );
    const response = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai/permissions`)
      .expect(200);
    const body = response.body as { rules: unknown[] };
    expect(body.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool: 'claude-code',
          scope: 'project',
          configPath: claudePath,
          effect: 'deny',
          rule: 'Bash(rm *)',
        }),
        expect.objectContaining({
          tool: 'opencode',
          scope: 'project',
          configPath: opencodePath,
          effect: 'ask',
          rule: 'edit(src/*)',
        }),
      ]),
    );
    await writeFile(opencodePath, '{ invalid json');
    const invalid = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai/permissions`)
      .expect(200);
    expect(
      (invalid.body as { unreadableFiles: string[] }).unreadableFiles,
    ).toContain(opencodePath);
  });

  it('masks credentials when reporting project MCP server configuration', async () => {
    const { app } = testApp!;
    await writeFile(
      join(projectPath, '.mcp.json'),
      JSON.stringify({
        mcpServers: {
          example: {
            command: 'node',
            args: ['server.js', '--token', 'private-value'],
            env: { API_KEY: 'private-value' },
          },
        },
      }),
    );
    const result = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}/ai/mcp-servers`)
      .expect(200);
    const { servers } = result.body as {
      servers: { name: string; target: string; envNames: string[] }[];
    };
    const server = servers.find((item) => item.name === 'example');
    expect(server).toMatchObject({
      target: 'node server.js --token ***',
      envNames: ['API_KEY'],
    });
    expect(JSON.stringify(server)).not.toContain('private-value');
  });
});
