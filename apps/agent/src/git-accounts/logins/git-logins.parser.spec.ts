import {
  parseCmdkeyList,
  parseCredentialManagerAccounts,
  parseCredentialsFile,
  parseGithubCliActiveUsers,
  parseGithubCliHosts,
  parseGitlabCliConfig,
} from './git-logins.parser.js';

const lines = (...values: string[]) => values.join('\r\n');

describe('parseGithubCliHosts', () => {
  it('finds several accounts on several hosts, without their tokens', () => {
    const logins = parseGithubCliHosts(
      lines(
        'github.com:',
        '    git_protocol: https',
        '    users:',
        '        Octo-1:',
        '            oauth_token: gho_secret',
        '        other:',
        '            oauth_token: gho_secret',
        '    oauth_token: gho_secret',
        '    user: Octo-1',
        'github.example.com:',
        '    users:',
        '        Octo-1:',
        '    user: Octo-1',
      ),
    );

    expect(logins).toEqual([
      { host: 'github.com', username: 'Octo-1' },
      { host: 'github.com', username: 'other' },
      { host: 'github.example.com', username: 'Octo-1' },
    ]);
  });

  it('reads the older format that has only one user', () => {
    expect(parseGithubCliHosts(lines('github.com:', '    user: bob'))).toEqual([
      { host: 'github.com', username: 'bob' },
    ]);
  });

  it.each(['', '{}'])('finds nothing in an empty file (%j)', (content) => {
    expect(parseGithubCliHosts(content)).toEqual([]);
  });

  it('drops names that would not be safe in a shell', () => {
    expect(
      parseGithubCliHosts(
        lines(
          'github.com:',
          '    users:',
          '        $(touch x):',
          '        ok:',
        ),
      ),
    ).toEqual([{ host: 'github.com', username: 'ok' }]);
  });
});

describe('a broken CLI config file', () => {
  it.each([
    ['an alias with no anchor', 'github.com:\n  user: *missing\n'],
    [
      'an alias bomb',
      'a: &a [x,x,x,x,x,x,x,x,x,x]\nb: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a,*a]\nc: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b,*b]\nd: [*c,*c,*c,*c,*c,*c,*c,*c,*c,*c]\n',
    ],
  ])('finds no accounts instead of throwing on %s', (_, content) => {
    expect(parseGithubCliHosts(content)).toEqual([]);
    expect(parseGithubCliActiveUsers(content).size).toBe(0);
    expect(parseGitlabCliConfig(content)).toEqual([]);
  });

  it('keeps the hosts that can still be read', () => {
    const content =
      'github.com:\n  user: alice\n    oops: x\ngitlab.com:\n  user: bob\n';

    expect(parseGithubCliHosts(content)).toEqual([
      { host: 'gitlab.com', username: 'bob' },
    ]);
  });
});

describe('parseGitlabCliConfig', () => {
  it('finds the account of each GitLab host and skips hosts without one', () => {
    expect(
      parseGitlabCliConfig(
        lines(
          'git_protocol: ssh',
          'hosts:',
          '    gitlab.com:',
          '        token: glpat-secret',
          '        user: ada.l',
          '    gitlab.example.com:',
          '        user: grace.h',
          '        use_keyring: "true"',
          '    gitlab.empty.com:',
          '        use_keyring: "true"',
        ),
      ),
    ).toEqual([
      { host: 'gitlab.com', username: 'ada.l' },
      { host: 'gitlab.example.com', username: 'grace.h' },
    ]);
  });

  it('skips a signed-out account whose username glab left behind', () => {
    expect(
      parseGitlabCliConfig(
        lines(
          'hosts:',
          '    gitlab.com:',
          '        user: ada.l',
          '        token:',
        ),
      ),
    ).toEqual([]);
  });
});

describe('parseCredentialManagerAccounts', () => {
  it('reads one GitHub account per line', () => {
    expect(
      parseCredentialManagerAccounts('one\r\ntwo\r\n').map(
        ({ username }) => username,
      ),
    ).toEqual(['one', 'two']);
  });
});

describe('parseCredentialsFile', () => {
  it('reads the accounts without their passwords and skips unsafe or broken lines', () => {
    const content = [
      'https://sam:fake-pass@github.com',
      'https://sam%40work.io:fake-pass@git.example.com:8443',
      'https://oauth2:fake-pass@gitlab.com',
      'https://a%24%28b%29:fake-pass@github.com',
      'https://%E0:fake-pass@github.com',
      'not a url',
    ].join('\n');

    expect(parseCredentialsFile(content)).toEqual([
      { host: 'github.com', username: 'sam' },
      { host: 'git.example.com:8443', username: 'sam@work.io' },
    ]);
  });
});

describe('parseCmdkeyList', () => {
  it('reads Git logins in any display language and keeps their exact target', () => {
    expect(
      parseCmdkeyList(
        lines(
          '    Ziel: LegacyGeneric:target=git:https://me@gitlab.example.com',
          '    Typ: Generisch',
          '    Benutzer: me',
          '    ',
          '    Ziel: Domain:target=server',
          '    Typ: Kennwort',
          '    Benutzer: admin',
        ),
      ),
    ).toEqual([
      {
        host: 'gitlab.example.com',
        username: 'me',
        target: 'git:https://me@gitlab.example.com',
      },
    ]);
  });

  it('skips entries whose username only stands for a token', () => {
    expect(
      parseCmdkeyList(
        lines(
          '    Target: LegacyGeneric:target=git:https://gitlab.com',
          '    Type: Generic',
          '    User: oauth2',
        ),
      ),
    ).toEqual([]);
  });
});
