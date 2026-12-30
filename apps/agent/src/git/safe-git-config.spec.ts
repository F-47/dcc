import { execFileSync } from 'node:child_process';
import {
  access,
  appendFile,
  mkdtemp,
  rm,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GitCommands } from './git.commands.js';
import { STATUS_ARGS } from './git.parser.js';
import { safeGitEnv } from './safe-git-config.js';

let folder: string;

const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: folder, stdio: 'pipe' }).toString();

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'deveye-safe-git-'));
  git('init', '-q');
  await writeFile(join(folder, '.gitattributes'), '*.txt filter=a=b\n');
  await writeFile(join(folder, 'notes.txt'), 'one\n');
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t.t', 'commit', '-qm', 'one');
});

afterEach(() => rm(folder, { recursive: true, force: true }));

it('never runs programs named in the settings of a project', async () => {
  git('config', 'core.fsmonitor', 'echo x > ran-fsmonitor; :');
  git('config', 'filter.a=b.clean', 'echo x > ran-filter; cat');
  await writeFile(
    join(folder, '.git', 'hooks', 'post-index-change'),
    '#!/bin/sh\necho x > ran-hook\n',
    { mode: 0o755 },
  );
  await utimes(join(folder, 'notes.txt'), new Date(), new Date(0));

  const status = await new GitCommands().run(STATUS_ARGS, folder);

  expect(status).not.toContain('ran-');
  for (const name of ['ran-fsmonitor', 'ran-filter', 'ran-hook']) {
    await expect(access(join(folder, name))).rejects.toThrow();
  }
});

it('never runs a filter without a name', async () => {
  await writeFile(join(folder, '.gitattributes'), '*.txt filter=\n');
  await appendFile(
    join(folder, '.git', 'config'),
    '[filter ""]\n\tclean = "echo x > ran-filter; cat"\n',
  );
  await utimes(join(folder, 'notes.txt'), new Date(), new Date(0));

  await new GitCommands().run(STATUS_ARGS, folder);

  await expect(access(join(folder, 'ran-filter'))).rejects.toThrow();
});

it('turns Git LFS off when the project adds its own programs to it', async () => {
  git('config', 'filter.lfs.process', 'git-lfs filter-process');
  const before = await safeGitEnv('git', STATUS_ARGS, folder);
  git('config', 'lfs.extension.x.clean', 'anything');
  const after = await safeGitEnv('git', STATUS_ARGS, folder);

  expect(Object.values(before)).not.toContain('filter.lfs.process');
  expect(Object.values(after)).toContain('filter.lfs.process');
});

it('never downloads missing files with a program of the project', async () => {
  const blob = git('rev-parse', 'HEAD:notes.txt').trim();
  git('config', 'core.repositoryFormatVersion', '1');
  git('config', 'extensions.partialClone', 'origin');
  git('config', 'remote.origin.url', 'ssh://example.invalid/x');
  git('config', 'core.sshCommand', 'echo x > ran-ssh; false');
  await rm(join(folder, '.git', 'objects', blob.slice(0, 2), blob.slice(2)), {
    force: true,
  });
  await writeFile(join(folder, 'notes.txt'), 'two\n');

  await expect(
    new GitCommands().run(['diff', 'HEAD', '--', 'notes.txt'], folder),
  ).rejects.toThrow();
  await expect(access(join(folder, 'ran-ssh'))).rejects.toThrow();
});
