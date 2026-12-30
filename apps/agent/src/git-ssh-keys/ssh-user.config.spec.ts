import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseUserSshConfig } from './ssh-user.config.js';

describe('parseUserSshConfig', () => {
  it('reads hosts with the keys that belong to them', () => {
    const hosts = parseUserSshConfig(
      [
        'IdentityFile ~/.ssh/for_every_host',
        'Host github-work gh',
        '  HostName github.com',
        '  IdentityFile ~/.ssh/id_work',
        'host=git.example.com',
        '\tidentityfile = "~/my keys/example"',
        '  IdentityFile ~/.ssh/%h',
      ].join('\r\n'),
    );

    expect(hosts).toEqual([
      { alias: 'github-work', keyPaths: [join(homedir(), '.ssh', 'id_work')] },
      { alias: 'gh', keyPaths: [join(homedir(), '.ssh', 'id_work')] },
      {
        alias: 'git.example.com',
        keyPaths: [join(homedir(), 'my keys', 'example')],
      },
    ]);
  });

  it('skips patterns and what belongs to a Match block', () => {
    const hosts = parseUserSshConfig(
      [
        'Host * !work -oProxyCommand=evil real',
        'Match user git',
        '  IdentityFile ~/.ssh/other',
      ].join('\n'),
    );

    expect(hosts).toEqual([{ alias: 'real', keyPaths: [] }]);
  });
});
