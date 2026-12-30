import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runAiTool } from '../ai-tools/installed/installed-ai-tools.js';
import { writeSummary } from './write-summary.js';

vi.mock('../ai-tools/installed/installed-ai-tools.js', () => ({
  runAiTool: vi.fn(),
}));

const basics = { overview: 'A shop.', stack: [], run: [] };

function reply(summary: object) {
  vi.mocked(runAiTool).mockResolvedValue(
    JSON.stringify({ is_error: false, structured_output: summary }),
  );
}

describe('writeSummary', () => {
  let root: string;
  let project: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'deveye-summary-'));
    project = join(root, 'shop');
    await mkdir(join(project, 'src'), { recursive: true });
    await writeFile(join(project, 'src', 'main.ts'), '');
    await writeFile(join(root, 'outside.ts'), '');
  });

  afterEach(() => rm(root, { recursive: true, force: true }));

  const write = (sections: ('startHere' | 'security')[]) =>
    writeSummary(
      { tool: 'claude-code', model: null, sections },
      'claude',
      project,
    );

  it('keeps only files that exist inside the project', async () => {
    const paths = ['src/main.ts', 'src/gone.ts', 'src', '../outside.ts'];
    reply({
      ...basics,
      startHere: [...paths, join(root, 'outside.ts')].map((path) => ({
        path,
        reason: 'Why',
      })),
    });

    const { summary } = await write(['startHere']);

    expect(summary.startHere).toEqual([{ path: 'src/main.ts', reason: 'Why' }]);
  });

  it('refuses a reply without a section that was asked for', async () => {
    reply(basics);

    await expect(write([])).resolves.toEqual({
      summary: basics,
      usage: null,
    });
    await expect(write(['security'])).rejects.toThrow();
  });
});
