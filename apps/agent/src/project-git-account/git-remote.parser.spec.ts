import { describe, expect, it } from 'vitest';
import { parseGitRemote } from './git-remote.parser.js';

describe('parseGitRemote', () => {
  it.each([
    ['https://github.com/me/repo.git', 'https', 'github.com'],
    ['https://GitLab.com/group/sub/repo', 'https', 'gitlab.com'],
    ['http://localhost:8080/me/repo', 'http', 'localhost:8080'],
    ['git@GitHub.com:me/repo.git', 'ssh', 'github.com'],
    ['github-work:me/repo', 'ssh', 'github-work'],
    ['ssh://git@example.com:2222/me/repo', 'ssh', 'example.com'],
  ])('reads %s', (url, protocol, host) => {
    expect(parseGitRemote(url)).toMatchObject({ protocol, host });
  });

  it.each(['C:\\repos\\x', 'C:/repos/x', '../repo', 'file:///c/x/y'])(
    'ignores the local path %s',
    (url) => {
      expect(parseGitRemote(url)).toBeNull();
    },
  );

  it('reports credentials in the URL without returning the password', () => {
    const remote = parseGitRemote('https://me%40x:secret@github.com/me/repo');

    expect(remote).toMatchObject({ username: 'me@x', hasPassword: true });
    expect(JSON.stringify(remote)).not.toContain('secret');
  });

  it('survives a malformed username', () => {
    expect(parseGitRemote('https://a%zz@github.com/me/repo')).toMatchObject({
      host: 'github.com',
      username: 'a%zz',
    });
  });
});
