import { gitAccountKeySchema, type TGitAccountKey } from '@dcc/shared';
import { parseDocument } from 'yaml';

type TWindowsCredential = TGitAccountKey & { target: string };

type TYamlMap = Record<string, unknown>;

const TOKEN_USERNAMES = ['oauth2', 'personalaccesstoken', 'x-access-token'];

export function toAccountId({ host, username }: TGitAccountKey) {
  return `${host}/${username}`.toLowerCase();
}

export function parseGithubCliHosts(content: string): TGitAccountKey[] {
  return Object.entries(readYamlMap(content)).flatMap(([host, entry]) => {
    if (!isMap(entry)) return [];

    const usernames = new Set(
      isMap(entry.users) ? Object.keys(entry.users) : [],
    );

    const user = readText(entry.user);

    if (user) usernames.add(user);

    return [...usernames].flatMap((username) => toLogin(host, username));
  });
}

export function parseGithubCliActiveUsers(content: string) {
  const activeUsers = new Map<string, string>();

  for (const [host, entry] of Object.entries(readYamlMap(content))) {
    const user = isMap(entry) ? readText(entry.user) : null;

    if (user) activeUsers.set(host.toLowerCase(), user);
  }

  return activeUsers;
}

export function parseGitlabCliConfig(content: string): TGitAccountKey[] {
  const { hosts } = readYamlMap(content);

  if (!isMap(hosts)) return [];

  return Object.entries(hosts).flatMap(([host, entry]) => {
    const user = isMap(entry) ? readText(entry.user) : null;

    if (!isMap(entry) || !user) return [];

    const isSignedIn =
      Boolean(entry.token) || String(entry.use_keyring) === 'true';

    return isSignedIn ? toLogin(host, user) : [];
  });
}

export function parseCredentialManagerAccounts(
  output: string,
): TGitAccountKey[] {
  return output
    .split(/\r?\n/)
    .flatMap((line) => toLogin('github.com', line.trim()));
}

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

// A broken file still gives what could be read, like gh and glab themselves.
// toJS() still throws on aliases it cannot or will not expand.
function readYamlMap(content: string): TYamlMap {
  try {
    const data: unknown = parseDocument(content).toJS();

    return isMap(data) ? data : {};
  } catch {
    return {};
  }
}

function isMap(value: unknown): value is TYamlMap {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A name of only digits is read from YAML as a number.
function readText(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : null;
}
