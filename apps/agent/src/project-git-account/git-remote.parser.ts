const HTTP_PROTOCOLS = ['http:', 'https:'];
const SSH_PROTOCOLS = ['ssh:', 'git+ssh:'];

export type TParsedRemote = {
  protocol: 'http' | 'https' | 'ssh';
  host: string;
  username: string | null;
  hasPassword: boolean;
};

// Credentials in the URL are reported, never returned. Local paths are not remotes here.
export function parseGitRemote(remoteUrl: string): TParsedRemote | null {
  return parseUrlRemote(remoteUrl) ?? parseScpRemote(remoteUrl);
}

function parseUrlRemote(remoteUrl: string): TParsedRemote | null {
  if (!URL.canParse(remoteUrl)) return null;

  const url = new URL(remoteUrl);

  if (SSH_PROTOCOLS.includes(url.protocol)) return toSshRemote(url.hostname);
  if (!HTTP_PROTOCOLS.includes(url.protocol)) return null;

  return {
    protocol: url.protocol === 'http:' ? 'http' : 'https',
    host: url.host,
    username: decodeUsername(url.username),
    hasPassword: url.password !== '',
  };
}

// `git@host:owner/repo.git`. A single-letter host is a Windows drive instead.
function parseScpRemote(remoteUrl: string): TParsedRemote | null {
  if (remoteUrl.includes('://')) return null;

  const match = /^(?:[^@/\\]+@)?([^:@/\\]{2,}):[^\\]+$/.exec(remoteUrl);

  return match ? toSshRemote(match[1]) : null;
}

function toSshRemote(host: string): TParsedRemote {
  return {
    protocol: 'ssh',
    host: host.toLowerCase(),
    username: null,
    hasPassword: false,
  };
}

function decodeUsername(username: string): string | null {
  try {
    return decodeURIComponent(username) || null;
  } catch (error) {
    // A malformed escape cannot be any account's username, so it stays as it is.
    if (error instanceof URIError) return username;

    throw error;
  }
}

// `owner/repo.git` of a remote URL, without any login it contains.
export function findRepositoryPath(remoteUrl: string): string | null {
  if (parseUrlRemote(remoteUrl)) {
    return new URL(remoteUrl).pathname.replace(/^\/+/, '') || null;
  }

  if (!parseScpRemote(remoteUrl)) return null;

  return (
    remoteUrl.slice(remoteUrl.indexOf(':') + 1).replace(/^\/+/, '') || null
  );
}

// Git sites take every SSH key as the user `git`, and know the account by the key.
export function toSshUrl(sshHost: string, repositoryPath: string) {
  return `git@${sshHost}:${repositoryPath}`;
}

export function toHttpsUrl(host: string, repositoryPath: string) {
  return `https://${host}/${repositoryPath}`;
}
