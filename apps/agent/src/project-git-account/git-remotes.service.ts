import { Injectable } from '@nestjs/common';
import { runTool } from '../common/run-tool.js';
import { GitCommands } from '../git/git.commands.js';
import { parseGitRemote, type TParsedRemote } from './git-remote.parser.js';

// Host names end up in the user's SSH config, which may run commands that contain them.
const PLAIN_HOST = /^[a-z0-9][a-z0-9._-]*$/;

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
    const names = (await this.gitCommands.run(['remote'], path))
      .split(/\r?\n/)
      .filter(Boolean)
      .sort((a, b) => Number(b === 'origin') - Number(a === 'origin'));

    const remotes = await Promise.all(
      names.map((name) => this.findByName(path, name)),
    );

    return remotes.flat();
  }

  async setUrl(path: string, name: string, url: string): Promise<void> {
    await this.gitCommands.run(
      ['remote', 'set-url', '--end-of-options', name, url],
      path,
    );
  }

  private async findByName(
    path: string,
    name: string,
  ): Promise<TNamedRemote[]> {
    const [fetchUrls, pushUrls] = await Promise.all([
      this.readUrls(path, name),
      this.readUrls(path, name, ['--push']),
    ]);
    const remotes = await Promise.all(
      [...new Set([...fetchUrls, ...pushUrls])].map((url) =>
        describeRemote(name, url),
      ),
    );

    return remotes.filter((remote) => remote !== null);
  }

  private async readUrls(path: string, name: string, options: string[] = []) {
    const output = await this.gitCommands.run(
      ['remote', 'get-url', ...options, '--all', '--end-of-options', name],
      path,
    );

    return output.split(/\r?\n/).filter(Boolean);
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
