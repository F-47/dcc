import {
  chmod,
  link,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readText, writeText } from './text-file.js';

const isWindows = process.platform === 'win32';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'deveye-text-file-'));
});

afterEach(() => rm(folder, { recursive: true, force: true }));

describe('readText', () => {
  it('returns null for a missing file', async () => {
    expect(await readText(join(folder, 'missing.json'))).toBeNull();
  });

  it('fails when the file exists but cannot be read', async () => {
    const unreadable = join(folder, 'hooks.json');
    await mkdir(unreadable);

    await expect(readText(unreadable)).rejects.toMatchObject({
      code: 'EISDIR',
    });
  });
});

describe('writeText', () => {
  it('creates the file with its folder and leaves nothing else behind', async () => {
    const file = join(folder, 'new', 'settings.json');

    await writeText(file, 'text');

    expect(await readFile(file, 'utf8')).toBe('text');
    expect(await readdir(join(folder, 'new'))).toEqual(['settings.json']);
  });

  it('keeps the last of several writes at once', async () => {
    const file = join(folder, 'settings.json');

    await Promise.all(['1', '2', '3'].map((text) => writeText(file, text)));

    expect(await readFile(file, 'utf8')).toBe('3');
  });

  it('does not write through a link that waits under a temporary name', async () => {
    const outside = join(folder, 'outside.txt');
    const file = join(folder, 'reviewer.md');
    await writeFile(outside, 'untouched');
    await link(outside, `${file}.tmp`);

    await writeText(file, 'text');

    expect(await readFile(file, 'utf8')).toBe('text');
    expect(await readFile(outside, 'utf8')).toBe('untouched');
  });

  // Windows needs extra rights for a link to a file, and has no permission bits.
  it.skipIf(isWindows)('writes to the target of a linked file', async () => {
    const target = join(folder, 'dotfiles.json');
    const file = join(folder, 'settings.json');
    await writeFile(target, 'old');
    await symlink(target, file);

    await writeText(file, 'new');

    expect(await readFile(target, 'utf8')).toBe('new');
  });

  it.skipIf(isWindows)('keeps the permissions of the file', async () => {
    const file = join(folder, 'settings.json');
    await writeFile(file, 'old');
    await chmod(file, 0o600);

    await writeText(file, 'new', 0o644);

    expect((await stat(file)).mode & 0o777).toBe(0o600);
  });
});
