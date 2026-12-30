import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  parseFirstChangedLine,
  resolveRepositoryFile,
} from './repository-file.js';

describe('resolveRepositoryFile', () => {
  let base: string;
  let root: string;

  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), 'deveye-repo-file-'));
    root = join(base, 'repo');
    await mkdir(join(root, 'src'), { recursive: true });
    await writeFile(join(root, 'src', 'app.ts'), '');
    await writeFile(join(base, 'secret.txt'), '');
  });

  afterEach(() => rm(base, { recursive: true, force: true }));

  it('resolves a path from the repository root', async () => {
    const file = await resolveRepositoryFile(root, 'src/app.ts');

    expect(file.relative).toBe('src/app.ts');
    expect(file.absolute).toMatch(/app\.ts$/);
  });

  it.each(['../secret.txt', 'src/../../secret.txt'])(
    'refuses %s, which leaves the repository',
    async (path) => {
      await expect(resolveRepositoryFile(root, path)).rejects.toThrow(
        'not inside the repository',
      );
    },
  );

  it('refuses an absolute path outside the repository', async () => {
    await expect(
      resolveRepositoryFile(root, join(base, 'secret.txt')),
    ).rejects.toThrow('not inside the repository');
  });

  it('refuses a link that points out of the repository', async () => {
    const outside = join(base, 'outside');
    await mkdir(outside);
    await writeFile(join(outside, 'secret.txt'), '');
    await symlink(
      outside,
      join(root, 'linked'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );

    await expect(
      resolveRepositoryFile(root, 'linked/secret.txt'),
    ).rejects.toThrow('not inside the repository');
  });

  it.each([
    ['missing.ts', 'file was not found'],
    ['src', 'folder, not a file'],
  ])('refuses %s, which is not a file', async (path, message) => {
    await expect(resolveRepositoryFile(root, path)).rejects.toThrow(message);
  });
});

describe('parseFirstChangedLine', () => {
  it('reads where the first change starts', () => {
    expect(parseFirstChangedLine('@@ -12,0 +13,4 @@ x\n@@ -40 +44 @@ y')).toBe(
      13,
    );
  });

  it('opens a change at the very top at line 1', () => {
    expect(parseFirstChangedLine('@@ -1,2 +0,0 @@')).toBe(1);
  });

  it('gives no line when nothing changed', () => {
    expect(parseFirstChangedLine('')).toBeNull();
  });
});
