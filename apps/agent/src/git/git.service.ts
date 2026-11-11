import type {
  TGitBranch,
  TGitCommitsQuery,
  TGitOverview,
  TGitStatus,
} from '@dcc/shared';
import {
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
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

@Injectable()
export class GitService {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly gitCommands: GitCommands,
  ) {}

  async overview(projectId: number): Promise<TGitOverview> {
    const status = await this.status(projectId);

    if (!status.isGitRepository) {
      return {
        status,
        recentCommits: createPaginatedResponse([], {
          limit: 5,
          offset: 0,
        }),
      };
    }

    const recentCommits = await this.commits(projectId, {
      limit: 5,
      offset: 0,
    });

    return { status, recentCommits };
  }

  async status(projectId: number): Promise<TGitStatus> {
    const project = await this.projectsService.findOne(projectId);

    await this.gitCommands.ensureProjectDirectory(project.path);

    try {
      await this.gitCommands.run(
        ['rev-parse', '--is-inside-work-tree'],
        project.path,
      );
    } catch (error) {
      if (this.gitCommands.getStderr(error).includes('not a git repository')) {
        return {
          isGitRepository: false,
          branch: null,
          isDetached: false,
          isClean: null,
          ahead: 0,
          behind: 0,
          files: [],
        };
      }

      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to check Git repository.');
    }

    try {
      const output = await this.gitCommands.run(
        ['status', '--porcelain=v1', '-z', '--branch'],
        project.path,
      );

      return parseGitStatus(output);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to retrieve Git status.');
    }
  }

  async branches(projectId: number): Promise<TGitBranch[]> {
    const project = await this.projectsService.findOne(projectId);

    await this.gitCommands.ensureProjectDirectory(project.path);
    await this.ensureGitRepository(project.path);

    try {
      const [localOutput, remoteOutput, currentBranch] = await Promise.all([
        this.gitCommands.run(
          ['for-each-ref', '--format=%(refname:short)', 'refs/heads/'],
          project.path,
        ),
        this.gitCommands.run(
          ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/'],
          project.path,
        ),
        this.gitCommands.run(['branch', '--show-current'], project.path),
      ]);

      return parseGitBranches(localOutput, remoteOutput, currentBranch);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to retrieve Git branches.',
      );
    }
  }

  async commits(projectId: number, query: TGitCommitsQuery) {
    const project = await this.projectsService.findOne(projectId);

    await this.gitCommands.ensureProjectDirectory(project.path);
    await this.ensureGitRepository(project.path);

    try {
      const revision = query.branch
        ? await this.resolveBranch(query.branch, project.path)
        : 'HEAD';

      const args = [
        'log',
        '--format=%x1e%H%x00%h%x00%s%x00%an%x00%ae%x00%aI',
        '-n',
        String(query.limit + 1),
        '--skip',
        String(query.offset),
        '--end-of-options',
        revision,
      ];

      const output = await this.gitCommands.run(args, project.path);
      const commits = parseGitCommits(output);

      return createPaginatedResponse(commits, query);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to retrieve Git commits.');
    }
  }

  private async ensureGitRepository(path: string): Promise<void> {
    try {
      await this.gitCommands.run(['rev-parse', '--is-inside-work-tree'], path);
    } catch (error) {
      if (this.gitCommands.getStderr(error).includes('not a git repository')) {
        throw new ConflictException('The project is not a Git repository.');
      }

      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to check Git repository.');
    }
  }

  private async resolveBranch(branch: string, cwd: string): Promise<string> {
    try {
      await this.gitCommands.run(['check-ref-format', '--branch', branch], cwd);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new NotFoundException(`Git branch "${branch}" was not found.`);
    }

    const refs = [`refs/heads/${branch}`, `refs/remotes/${branch}`];

    for (const ref of refs) {
      try {
        const output = await this.gitCommands.run(
          ['rev-parse', '--verify', '--quiet', '--end-of-options', ref],
          cwd,
        );

        return output.trim();
      } catch (error) {
        if (error instanceof HttpException) {
          throw error;
        }
      }
    }

    throw new NotFoundException(`Git branch "${branch}" was not found.`);
  }
}
