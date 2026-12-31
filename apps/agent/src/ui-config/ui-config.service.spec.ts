import { mkdir, mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';

let home: string;

vi.mock('node:os', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:os')>()),
  homedir: () => home,
}));

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'deveye-ui-config-'));
});

afterEach(() => rm(home, { recursive: true, force: true }));

it('picks up ui.json once it can be read, when it could not at the start', async () => {
  const configFile = join(home, '.deveye', 'ui', 'ui.json');
  await mkdir(configFile, { recursive: true });
  const { UiConfigService } = await import('./ui-config.service.js');
  const service = new UiConfigService({} as AgentTerminalsService);
  vi.spyOn(service['logger'], 'warn').mockImplementation(() => {});

  try {
    await service.onModuleInit();
    await rmdir(configFile);
    await writeFile(configFile, '{ "statusBar": { "left": [] } }');

    await vi.waitFor(
      () =>
        expect(service.state$.value.config).toEqual({
          statusBar: { left: [] },
        }),
      { timeout: 5000 },
    );
  } finally {
    service.onModuleDestroy();
  }
}, 10_000);

it('still applies ui.json after the mods folder was deleted', async () => {
  vi.resetModules();
  const folder = join(home, '.deveye', 'ui');
  const { UiConfigService } = await import('./ui-config.service.js');
  const service = new UiConfigService({} as AgentTerminalsService);

  try {
    await service.onModuleInit();
    await rm(join(folder, 'mods'), { recursive: true });
    await writeFile(join(folder, 'ui.json'), '{ "radius": 0 }');

    await vi.waitFor(
      () => expect(service.state$.value.config).toEqual({ radius: 0 }),
      { timeout: 5000 },
    );
  } finally {
    service.onModuleDestroy();
  }
}, 10_000);
