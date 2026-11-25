import { gitAccountKeySchema, type TGitAccountKey } from '@dcc/shared';

type TWindowsCredential = TGitAccountKey & { target: string };

// Usernames that stand for a token, so they do not say whose login it is.
const TOKEN_USERNAMES = ['oauth2', 'personalaccesstoken', 'x-access-token'];

export function toAccountId({ host, username }: TGitAccountKey) {
  return `${host}/${username}`.toLowerCase();
}

// GitHub CLI's hosts.yml: `host: { user, users: { name } }`.
export function parseGithubCliHosts(content: string): TGitAccountKey[] {
  const users = new Map<string, Set<string>>();

  for (const { path, value } of readYamlKeys(content)) {
    const [host, section, username] = path;
    const known = users.get(host) ?? new Set<string>();

    users.set(host, known);

    if (path.length === 2 && section === 'user' && value) known.add(value);
    if (path.length === 3 && section === 'users') known.add(username);
  }

  return [...users].flatMap(([host, usernames]) =>
    [...usernames].flatMap((username) => toLogin(host, username)),
  );
}

// The account GitHub CLI answers Git with, by host.
export function parseGithubCliActiveUsers(content: string) {
  return new Map(
    readYamlKeys(content)
      .filter(({ path }) => path.length === 2 && path[1] === 'user')
      .map(({ path, value }): [string, string] => [
        path[0].toLowerCase(),
        value,
      ]),
  );
}

// GitLab CLI's config.yml: `hosts: { host: { user, token or use_keyring } }`, one account per host.
// Signing out removes the token but keeps the user, so a user alone is not signed in.
export function parseGitlabCliConfig(content: string): TGitAccountKey[] {
  const users = new Map<string, string>();
  const signedInHosts = new Set<string>();

  for (const { path, value } of readYamlKeys(content)) {
    const [section, host, key] = path;

    if (path.length !== 3 || section !== 'hosts') continue;

    if (key === 'user') users.set(host, value);
    if (key === 'token' && value) signedInHosts.add(host);
    if (key === 'use_keyring' && value === 'true') signedInHosts.add(host);
  }

  return [...users]
    .filter(([host]) => signedInHosts.has(host))
    .flatMap(([host, username]) => toLogin(host, username));
}

export function parseCredentialManagerAccounts(
  output: string,
): TGitAccountKey[] {
  return output
    .split(/\r?\n/)
    .flatMap((line) => toLogin('github.com', line.trim()));
}

// cmdkey translates its labels, so fields are read by position: target, type, user.
export function parseCmdkeyList(output: string): TWindowsCredential[] {
  return output.split(/\r?\n\s*\r?\n/).flatMap((block) => {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const targetIndex = lines.findIndex((line) => line.includes('target=git:'));

    if (targetIndex === -1) return [];

    const url = lines[targetIndex].split('target=git:')[1];
    const username = lines[targetIndex + 2]?.replace(/^[^:]*:\s*/, '') ?? '';

    if (!URL.canParse(url)) return [];

    return toLogin(new URL(url).host, username).map((login) => ({
      ...login,
      target: `git:${url}`,
    }));
  });
}

function toLogin(host: string, username: string): TGitAccountKey[] {
  const key = gitAccountKeySchema.safeParse({ host, username });

  return key.success && !TOKEN_USERNAMES.includes(username.toLowerCase())
    ? [key.data]
    : [];
}

// Both files can hold tokens. Callers return host and user names only, never a token's value.
function readYamlKeys(content: string) {
  const parents: { indent: number; key: string }[] = [];
  const entries: { path: string[]; value: string }[] = [];

  for (const line of content.split(/\r?\n/)) {
    const match = /^( *)([^\s#:][^:]*):(.*)$/.exec(line);

    if (!match) continue;

    const indent = match[1].length;

    while (parents.length > 0 && parents[parents.length - 1].indent >= indent) {
      parents.pop();
    }

    parents.push({ indent, key: unquote(match[2]) });
    entries.push({
      path: parents.map((parent) => parent.key),
      value: unquote(match[3]),
    });
  }

  return entries;
}

function unquote(value: string) {
  return value.trim().replace(/^(["'])(.*)\1$/, '$2');
}
