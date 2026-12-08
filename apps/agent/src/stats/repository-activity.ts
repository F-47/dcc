import { Injectable } from '@nestjs/common';
import { homedir } from 'node:os';
import { GitCommands } from '../git/git.commands.js';
import { parseGitStatus } from '../git/git.parser.js';
import { GitService } from '../git/git.service.js';

export type TAuthoredCommit = {
  hash: string;
  authorEmail: string;
  date: Date;
};

export type TRepositoryActivity = {
  commits: TAuthoredCommit[];
  changedFiles: number;
  unpushedCommits: number;
};

@Injectable()
export class RepositoryActivityReader {
  constructor(
    private readonly gitCommands: GitCommands,
    private readonly gitService: GitService,
  ) {}

  async read(path: string, since: Date): Promise<TRepositoryActivity | null> {
    await this.gitCommands.ensureProjectDirectory(path);

    if (!(await this.gitService.isGitRepository(path))) return null;

    const [commits, changedFiles, unpushedCommits] = await Promise.all([
      this.readCommits(path, since),
      this.countChangedFiles(path),
      this.countUnpushedCommits(path),
    ]);

    return { commits, changedFiles, unpushedCommits };
  }

  async readGlobalEmail(): Promise<string | null> {
    const output = await this.gitCommands
      .run(['config', '--global', '--get', 'user.email'], homedir())
      .catch(() => '');

    return output.trim() || null;
  }

  // --all would also read refs/stash, whose "index on" commits are not real work.
  private async readCommits(
    path: string,
    since: Date,
  ): Promise<TAuthoredCommit[]> {
    const output = await this.gitCommands.run(
      [
        'log',
        '--branches',
        '--remotes',
        '--no-merges',
        `--since=${since.toISOString()}`,
        '--format=%H%x00%ae%x00%aI',
      ],
      path,
    );

    return output
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [hash, authorEmail, date] = line.split('\0');

        return { hash, authorEmail, date: new Date(date) };
      });
  }

  private async countChangedFiles(path: string): Promise<number> {
    const output = await this.gitCommands.run(
      ['status', '--porcelain=v1', '-z', '--branch'],
      path,
    );

    return parseGitStatus(output).files.length;
  }

  private async countUnpushedCommits(path: string): Promise<number> {
    const hasCommits = await this.gitCommands
      .run(['rev-parse', '--verify', '--quiet', 'HEAD'], path)
      .then(() => true)
      .catch(() => false);

    if (!hasCommits) return 0;

    const output = await this.gitCommands.run(
      ['rev-list', '--count', 'HEAD', '--not', '--remotes'],
      path,
    );

    return Number(output.trim());
  }
}
