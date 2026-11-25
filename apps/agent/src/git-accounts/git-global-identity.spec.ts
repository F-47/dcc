import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readGlobalIdentity,
  replaceGlobalIdentity,
} from './git-global-identity.js';

const identity = { name: 'Octo-1', email: 'f@example.com' };
const done = () => Promise.resolve();

// Runs the real Git against a config file that stands in for the global one.
describe('global Git identity', { timeout: 30_000 }, () => {
  const originalEnv = { ...process.env };
  let directory: string;
  let configFile: string;

  const writeConfig = (...lines: string[]) =>
    writeFile(configFile, `${lines.join('\n')}\n`);
  const readConfig = () => readFile(configFile, 'utf8');

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'dcc-global-'));
    configFile = join(directory, 'gitconfig');
    process.env.GIT_CONFIG_GLOBAL = configFile;
    await writeConfig(
      '[user]',
      '\tname = Old Name',
      '\temail = old@example.com',
      '[credential]',
      '\thelper = manager',
    );
  });

  afterEach(async () => {
    process.env = { ...originalEnv };
    await rm(directory, { recursive: true, force: true });
  });

  it('replaces only the name and email', async () => {
    await replaceGlobalIdentity(identity, done);

    await expect(readGlobalIdentity()).resolves.toEqual(identity);
    expect(await readConfig()).toContain('helper = manager');
  });

  it('works when no identity was set', async () => {
    await writeConfig('[core]', '\tautocrlf = true');

    await expect(readGlobalIdentity()).resolves.toEqual({
      name: null,
      email: null,
    });
    await replaceGlobalIdentity(identity, done);
    await expect(readGlobalIdentity()).resolves.toEqual(identity);
  });

  it('puts the previous identity back when a later step fails', async () => {
    const before = await readConfig();

    await expect(
      replaceGlobalIdentity(identity, () => Promise.reject(new Error('gh'))),
    ).rejects.toThrow('gh');
    expect(await readConfig()).toBe(before);
  });

  it('removes what it added when there was nothing to put back', async () => {
    await writeConfig('[core]', '\tautocrlf = true');

    await expect(
      replaceGlobalIdentity(identity, () => Promise.reject(new Error('gh'))),
    ).rejects.toThrow('gh');
    await expect(readGlobalIdentity()).resolves.toEqual({
      name: null,
      email: null,
    });
  });

  it('refuses when an included file would override the change', async () => {
    const included = join(directory, 'included').replaceAll('\\', '/');
    await writeFile(included, '[user]\n\temail = included@example.com\n');
    await writeConfig(
      '[user]',
      '\tname = Old Name',
      '[include]',
      `\tpath = ${included}`,
    );

    await expect(replaceGlobalIdentity(identity, done)).rejects.toThrow(
      /included by your global Git config/,
    );
    await expect(readGlobalIdentity()).resolves.toEqual({
      name: 'Old Name',
      email: 'included@example.com',
    });
  });
});
