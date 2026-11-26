import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { knownHostsPath } from './ssh-account.config.js';
import {
  forgetHost,
  isImpostor,
  isPublished,
  isTrustedByDcc,
  trustHostKey,
} from './ssh-host-keys.js';

const GITHUB = 'SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU';
const OTHER = 'SHA256:uNiVztksCsDhcc0u9e8BujQXVUpKZIDTMczCvj3tD2s';

const toHostKey = (fingerprint: string) => ({ line: '', fingerprint });

describe('SSH host keys', () => {
  const { HOME, USERPROFILE } = process.env;
  let home: string;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'dcc-hosts-'));
    process.env.HOME = home;
    process.env.USERPROFILE = home;
  });

  afterEach(async () => {
    restoreEnv('HOME', HOME);
    restoreEnv('USERPROFILE', USERPROFILE);
    await rm(home, { recursive: true, force: true });
  });

  it.each([
    ['github.com', GITHUB, true, false],
    ['github.com', OTHER, false, true],
    ['gitlab.com', GITHUB, false, true],
    ['git.example.com', GITHUB, false, false],
    ['github.com.example.com', OTHER, false, false],
  ])('%s with %s: published %s, impostor %s', (host, print, yes, no) => {
    expect(isPublished(host, toHostKey(print))).toBe(yes);
    expect(isImpostor(host, toHostKey(print))).toBe(no);
  });

  it('forgets one server and keeps the others', async () => {
    const line = (name: string) => `${name} ssh-ed25519 AAAA`;

    for (const name of ['git.test', '[git.test]:2222', 'git.test.example'])
      await trustHostKey({ line: line(name), fingerprint: GITHUB });

    expect(await isTrustedByDcc({ hostname: 'git.test', port: '22' })).toBe(
      true,
    );

    await forgetHost({ hostname: 'git.test', port: '22' });

    expect(await isTrustedByDcc({ hostname: 'git.test', port: '22' })).toBe(
      false,
    );
    expect(await readFile(knownHostsPath(), 'utf8')).toBe(
      `${line('[git.test]:2222')}\n${line('git.test.example')}\n`,
    );
  });

  it('trusts nothing without a file', async () => {
    expect(await isTrustedByDcc({ hostname: 'git.test', port: '22' })).toBe(
      false,
    );
  });
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
