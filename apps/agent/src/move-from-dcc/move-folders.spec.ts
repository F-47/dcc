import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const home = await mkdtemp(join(tmpdir(), 'deveye-move-'));
const profile = join(home, '.bashrc');

// The real shells would lead to the profiles of whoever runs this.
vi.mock('node:os', async (original) => ({
  ...(await original<typeof import('node:os')>()),
  homedir: () => home,
}));
vi.mock('../aliases/alias-shells.js', () => ({
  ALIASES_FOLDER: join(home, '.deveye', 'aliases'),
  findShellTargets: () => Promise.resolve([{ profile }]),
}));
vi.mock('./move-cmd-aliases.js', () => ({ moveCmdAliases: () => undefined }));

const { moveOldFolders } = await import('./move-folders.js');

const read = (path: string) => readFile(join(home, path), 'utf8');

async function write(path: string, text: string) {
  await mkdir(dirname(join(home, path)), { recursive: true });
  await writeFile(join(home, path), text);
}

beforeEach(async () => {
  await rm(home, { recursive: true, force: true });
  await mkdir(home);
});
afterAll(() => rm(home, { recursive: true, force: true }));

it('moves the data when a new folder without a database is in the way', async () => {
  await write('.dcc/dcc.db', 'data');
  await write('.deveye/ui/ui.json', '{}');

  await moveOldFolders();

  expect(await read('.deveye/deveye.db')).toBe('data');
  const setAside = (await readdir(home)).find((name) =>
    name.startsWith('.deveye-unused-'),
  );
  expect(await read(`${setAside}/ui/ui.json`)).toBe('{}');
});

it('leaves the old folder alone when the new one has a database', async () => {
  await write('.dcc/dcc.db', 'old');
  await write('.deveye/deveye.db', 'new');

  await moveOldFolders();

  expect(await read('.dcc/dcc.db')).toBe('old');
  expect(await read('.deveye/deveye.db')).toBe('new');
});

it('moves the data of DCC and everything that points to it, once', async () => {
  const old = join(home, '.dcc', 'aliases', 'scripts', 'go.sh');
  await write('.dcc/dcc.db', 'data');
  await write('.dcc/dcc.db-wal', 'changes');
  await write('.dcc/aliases/aliases.json', JSON.stringify([{ command: old }]));
  await write('.ssh/dcc/github.com-sam_ed25519', 'key');
  await write('.ssh/dcc/github.com-sam.config', `"${home}/.ssh/dcc/x"`);
  await write('.codex/hooks.json', '"/home/sam/.dcc/dcc-alert-hook.mjs"');
  await writeFile(
    profile,
    'if [ -f "$HOME/.dcc/aliases/bash.sh" ]; then :; fi # Aliases from DCC\ncd ~/code/dcc\n',
  );

  await moveOldFolders();
  await moveOldFolders();

  expect((await readdir(home)).sort()).toEqual([
    '.bashrc',
    '.codex',
    '.deveye',
    '.ssh',
  ]);
  expect(await read('.deveye/deveye.db')).toBe('data');
  expect(await read('.deveye/deveye.db-wal')).toBe('changes');
  expect(await read('.deveye/aliases/aliases.json')).toBe(
    JSON.stringify([{ command: old.replace('.dcc', '.deveye') }]),
  );
  expect(await read('.ssh/deveye/github.com-sam_ed25519')).toBe('key');
  expect(await read('.ssh/deveye/github.com-sam.config')).toBe(
    `"${home}/.ssh/deveye/x"`,
  );
  expect(await read('.codex/hooks.json')).toBe(
    '"/home/sam/.deveye/deveye-alert-hook.mjs"',
  );
  expect(await read('.bashrc')).toBe(
    'if [ -f "$HOME/.deveye/aliases/bash.sh" ]; then :; fi # Aliases from DevEye\ncd ~/code/dcc\n',
  );
});
