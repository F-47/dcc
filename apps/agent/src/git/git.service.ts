import type {
  TGitBranch,
  TGitCommitsQuery,
  TGitOverview,
  TGitStatus,
} from '@dcc/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createPaginatedResponse } from '../common/utils/pagination.utils.js';
import { ProjectsService } from '../projects/projects.service.js';
import { GitCommands } from './git.commands.js';
import {
  parseGitBranches,
  parseGitCommits,
  parseGitStatus,
} from './git.parser.js';

const RECENT_COMMITS_QUERY = { limit: 5, offset: 0 };

const NOT_A_REPOSITORY_STATUS: TGitStatus = {
  isGitRepository: false,
  branch: null,
  isDetached: false,
  isClean: null,
  ahead: 0,
  behind: 0,
  files: [],
};

@Injectable()
export class GitService {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly gitCommands: GitCommands,
  ) {}

  async overview(projectId: number): Promise<TGitOverview> {
    const path = await this.getProjectPath(projectId);

    if (!(await this.isGitRepository(path))) {
      return {
        status: NOT_A_REPOSITORY_STATUS,
        recentCommits: createPaginatedResponse([], RECENT_COMMITS_QUERY),
      };
    }

    const [status, recentCommits] = await Promise.all([
      this.readStatus(path),
      this.readCommits(path, RECENT_COMMITS_QUERY),
    ]);

    return { status, recentCommits };
  }

  async status(projectId: number): Promise<TGitStatus> {
    const path = await this.getProjectPath(projectId);

    return (await this.isGitRepository(path))
      ? this.readStatus(path)
      : NOT_A_REPOSITORY_STATUS;
  }

  async branches(projectId: number): Promise<TGitBranch[]> {
    const path = await this.getRepositoryPath(projectId);

    const [localOutput, remoteOutput, currentBranch] = await Promise.all([
      this.gitCommands.run(
        ['for-each-ref', '--format=%(refname:short)', 'refs/heads/'],
        path,
      ),
      this.gitCommands.run(
        ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/'],
        path,
      ),
      this.gitCommands.run(['branch', '--show-current'], path),
    ]);

    return parseGitBranches(localOutput, remoteOutput, currentBranch);
  }

  async commits(projectId: number, query: TGitCommitsQuery) {
    const path = await this.getRepositoryPath(projectId);

    return this.readCommits(path, query);
  }

  private async getProjectPath(projectId: number): Promise<string> {
    const { path } = await this.projectsService.findOne(projectId);

    await this.gitCommands.ensureProjectDirectory(path);

    return path;
  }

  private async getRepositoryPath(projectId: number): Promise<string> {
    const path = await this.getProjectPath(projectId);

    if (!(await this.isGitRepository(path))) {
      throw new ConflictException('The project is not a Git repository.');
    }

    return path;
  }

  private async isGitRepository(path: string): Promise<boolean> {
    try {
      await this.gitCommands.run(['rev-parse', '--is-inside-work-tree'], path);
      return true;
    } catch (error) {
      if (this.gitCommands.getStderr(error).includes('not a git repository')) {
        return false;
      }

      throw error;
    }
  }

  private async readStatus(path: string): Promise<TGitStatus> {
    const output = await this.gitCommands.run(
      ['status', '--porcelain=v1', '-z', '--branch'],
      path,
    );

    return parseGitStatus(output);
  }

  private async readCommits(path: string, query: TGitCommitsQuery) {
    const revision = query.branch
      ? await this.resolveBranch(query.branch, path)
      : 'HEAD';

    const output = await this.gitCommands.run(
      [
        'log',
        '--format=%x1e%H%x00%h%x00%s%x00%an%x00%ae%x00%aI',
        '-n',
        String(query.limit + 1),
        '--skip',
        String(query.offset),
        '--end-of-options',
        revision,
      ],
      path,
    );

    return createPaginatedResponse(parseGitCommits(output), query);
  }

  private async resolveBranch(branch: string, cwd: string): Promise<string> {
    const notFound = new NotFoundException(
      `Git branch "${branch}" was not found.`,
    );

    await this.gitCommands
      .run(['check-ref-format', '--branch', branch], cwd)
      .catch(() => {
        throw notFound;
      });

    for (const ref of [`refs/heads/${branch}`, `refs/remotes/${branch}`]) {
      const hash = await this.gitCommands
        .run(['rev-parse', '--verify', '--quiet', '--end-of-options', ref], cwd)
        .catch(() => null);

      if (hash) return hash.trim();
    }

    throw notFound;
  }
}
