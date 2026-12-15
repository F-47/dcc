import { Injectable } from '@nestjs/common';
import { runTool } from '../common/run-tool.js';
import { GitCommands } from '../git/git.commands.js';
import { parseGitRemote, type TParsedRemote } from './git-remote.parser.js';

// Host names end up in the user's SSH config, which may run commands that contain them.
const PLAIN_HOST = /^[a-z0-9][a-z0-9._-]*$/;
const REMOTE_LINE = /^([^\t\n]+)\t(.+) \((?:fetch|push)\)/gm;

// `url` may contain a login, so it stays in the agent.
export type TNamedRemote = TParsedRemote & {
  name: string;
  url: string;
  urlHost: string;
};

@Injectable()
export class GitRemotesService {
  constructor(private readonly gitCommands: GitCommands) {}

  async findAll(path: string): Promise<TNamedRemote[]> {
    const output = await this.gitCommands.run(['remote', '-v'], path);
    const urls = new Map(
      [...output.matchAll(REMOTE_LINE)].map(([, name, url]) => [
        `${name}\t${url}`,
        { name, url },
      ]),
    );
    const remotes = await Promise.all(
      [...urls.values()]
        .sort(
          (a, b) => Number(b.name === 'origin') - Number(a.name === 'origin'),
        )
        .map(({ name, url }) => describeRemote(name, url)),
    );

    return remotes.filter((remote) => remote !== null);
  }

  async setUrl(path: string, name: string, url: string): Promise<void> {
    await this.gitCommands.run(
      ['remote', 'set-url', '--end-of-options', name, url],
      path,
    );
  }
}

export async function describeRemote(
  name: string,
  url: string,
): Promise<TNamedRemote | null> {
  const remote = parseGitRemote(url);

  return remote
    ? resolveSshAlias({ ...remote, name, url, urlHost: remote.host })
    : null;
}

// `git@github-work:…` may be an alias in the SSH config, so ssh is asked for the real host.
// Without ssh the name in the URL is the best answer there is.
async function resolveSshAlias(remote: TNamedRemote): Promise<TNamedRemote> {
  if (remote.protocol !== 'ssh' || !PLAIN_HOST.test(remote.host)) return remote;

  try {
    const output = await runTool('ssh', ['-G', remote.host]);
    const host = /^hostname (.+)$/m.exec(output)?.[1].trim();

    return host ? { ...remote, host: host.toLowerCase() } : remote;
  } catch {
    return remote;
  }
}
