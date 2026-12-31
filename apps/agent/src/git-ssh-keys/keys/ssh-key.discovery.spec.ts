import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { discoverAccounts, findSites } from './ssh-key.discovery.js';
import { findKeyFiles } from './ssh-key.files.js';
import { runSshKeygen } from './ssh-keygen.js';

// Answers like the sites do, and notes which key was offered to which host.
const FAKE_SSH = `#!/bin/sh
home=$(dirname "$0")/..
if [ "$1" = -G ]; then
  case $2 in
    github-work) echo "hostname github.com"; echo "user git" ;;
    code.example.com) echo "hostname 10.0.0.5"; echo "user git" ;;
    production) echo "hostname production.example.com"; echo "user root" ;;
    *) echo "hostname $2"; echo "user someone" ;;
  esac
  exit 0
fi
for target; do :; done
key=$(sed -n 's/^ *IdentityFile "\\(.*\\)"$/\\1/p' "$2")
name=$(basename "$key")
echo "$target $name" >> "$home/attempts"
case "$target $name" in
  "git@github.com personal" | "git@github.com laptop") echo "Hi Alice! You've successfully authenticated, but GitHub does not provide shell access." >&2; exit 1 ;;
  "git@github.com deploy") echo "Hi alice/website! You've successfully authenticated, but GitHub does not provide shell access." >&2; exit 1 ;;
  "git@gitlab.com personal") echo "Welcome to GitLab, @alice.w!"; exit 0 ;;
  "git@code.example.com work") echo "Welcome to GitLab, @asmith!"; exit 0 ;;
  "git@git.offline.test "*) echo "ssh: connect to host git.offline.test port 22: Connection timed out" >&2; exit 255 ;;
esac
echo "$target: Permission denied (publickey)." >&2
exit 255
`;

describe('discoverAccounts', { timeout: 60_000 }, () => {
  let home: string;

  const createKey = (name: string, passphrase = '') =>
    runSshKeygen([
      '-q',
      '-t',
      'ed25519',
      '-N',
      passphrase,
      '-f',
      join(home, '.ssh', name),
    ]);
  const key = (name: string) => join(home, '.ssh', name);
  const discover = async (
    knownHosts: string[] = [],
    projectHosts: string[] = [],
  ) =>
    discoverAccounts(
      await findKeyFiles(),
      await findSites(knownHosts, projectHosts),
    );
  const readAttempts = async () =>
    (await readFile(join(home, 'attempts'), 'utf8')).trim().split('\n');

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'deveye-discovery-'));
    await mkdir(join(home, '.ssh'), { mode: 0o700 });
    await mkdir(join(home, 'bin'));
    const ssh = join(home, 'bin', 'ssh');
    await writeFile(ssh, FAKE_SSH);
    await chmod(ssh, 0o755);
    vi.stubEnv('HOME', home);
    vi.stubEnv('USERPROFILE', home);
    vi.stubEnv('GIT_SSH_COMMAND', `"${ssh.replaceAll('\\', '/')}"`);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  });

  it('names the account of each key and keeps every key of one account', async () => {
    await createKey('laptop');
    await createKey('personal');

    const { accounts, otherKeys, failedHosts } = await discover();

    expect(accounts).toEqual([
      {
        host: 'github.com',
        username: 'Alice',
        keyPaths: [key('laptop'), key('personal')],
      },
      {
        host: 'gitlab.com',
        username: 'alice.w',
        keyPaths: [key('personal')],
      },
    ]);
    expect({ otherKeys, failedHosts }).toEqual({
      otherKeys: [],
      failedHosts: [],
    });
  });

  it('explains the keys that lead to no account', async () => {
    await createKey('deploy');
    await createKey('locked', 'a passphrase');
    await createKey('unused');
    await createKey('broken');
    await writeFile(key('broken'), 'not a key');

    const { accounts, otherKeys } = await discover();

    expect(accounts).toEqual([]);
    expect(otherKeys).toEqual(
      expect.arrayContaining([
        { path: key('deploy'), reason: 'repository', host: 'github.com' },
        { path: key('locked'), reason: 'passphrase', host: null },
        { path: key('unused'), reason: 'unknown', host: null },
        {
          path: key('broken'),
          reason: expect.stringMatching(/invalid|unprotected/) as string,
          host: null,
        },
      ]),
    );
  });

  it('only offers a configured Git server its own key, and never contacts other servers', async () => {
    await createKey('personal');
    await createKey('work');
    await writeFile(
      join(home, '.ssh', 'config'),
      [
        'Host github-work',
        '  IdentityFile ~/.ssh/work',
        'Host code.example.com',
        '  IdentityFile ~/.ssh/work',
        'Host production',
        '  IdentityFile ~/.ssh/personal',
      ].join('\n'),
    );

    const { accounts, hosts } = await discover();
    const attempts = await readAttempts();

    expect(hosts).toEqual(['github.com', 'gitlab.com', 'code.example.com']);
    expect(accounts).toContainEqual({
      host: 'code.example.com',
      username: 'asmith',
      keyPaths: [key('work')],
    });
    expect(attempts.filter((line) => line.includes('code.example'))).toEqual([
      'git@code.example.com work',
    ]);
    expect(attempts.join()).not.toMatch(/production|github-work/);
  });

  it('tries the sites of projects, but not an alias of a listed one', async () => {
    await createKey('work');

    const { accounts, hosts } = await discover(
      [],
      ['code.example.com', 'github-work'],
    );

    expect(hosts).toEqual(['github.com', 'gitlab.com', 'code.example.com']);
    expect(accounts).toEqual([
      { host: 'code.example.com', username: 'asmith', keyPaths: [key('work')] },
    ]);
  });

  it('asks a host that cannot be reached once and still answers for the others', async () => {
    await createKey('laptop');
    await createKey('personal');

    const { accounts, failedHosts } = await discover(['git.offline.test:8443']);

    expect(failedHosts).toEqual([
      { host: 'git.offline.test', state: 'unreachable' },
    ]);
    expect(accounts).toHaveLength(2);
    expect(
      (await readAttempts()).filter((line) => line.includes('offline')),
    ).toHaveLength(1);
  });

  it('contacts nobody without keys and leaves no files behind', async () => {
    expect(await discover()).toMatchObject({ accounts: [], hosts: [] });

    await createKey('personal');
    await discover();

    expect(
      (await readdir(join(home, '.ssh', 'deveye'))).filter((name) =>
        name.startsWith('.try-'),
      ),
    ).toEqual([]);
  });
});
