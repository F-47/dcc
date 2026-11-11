import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { ProjectsService } from '../projects/projects.service.js';

type TGitFile = {
  status: string;
  path: string;
  originalPath?: string;
};

type TGitBranch = {
  name: string;
  type: 'LOCAL' | 'REMOTE';
  isCurrent: boolean;
};

@Injectable()
export class GitService {
  constructor(private readonly projectsService: ProjectsService) {}

  async status(projectId: number) {
    const project = await this.projectsService.findOne(projectId);

    await this.ensureProjectDirectory(project.path);

    try {
      await this.runGit(['rev-parse', '--is-inside-work-tree'], project.path);
    } catch (error) {
      if (this.getStderr(error).includes('not a git repository')) {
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
      const output = await this.runGit(
        ['status', '--porcelain=v1', '-z', '--branch'],
        project.path,
      );

      return this.parseStatus(output);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to retrieve Git status.');
    }
  }

  async branches(projectId: number) {
    const project = await this.projectsService.findOne(projectId);

    await this.ensureProjectDirectory(project.path);
    await this.ensureGitRepository(project.path);

    try {
      const [localOutput, remoteOutput, currentBranch] = await Promise.all([
        this.runGit(
          ['for-each-ref', '--format=%(refname:short)', 'refs/heads/'],
          project.path,
        ),
        this.runGit(
          ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/'],
          project.path,
        ),
        this.runGit(['branch', '--show-current'], project.path),
      ]);

      const currentBranchName = currentBranch.trim();

      if (!localOutput.trim() && !remoteOutput.trim()) {
        return [];
      }

      const localBranches: TGitBranch[] = localOutput
        .split('\n')
        .filter(Boolean)
        .map((name) => ({
          name,
          type: 'LOCAL',
          isCurrent: name === currentBranchName,
        }));

      const remoteBranches: TGitBranch[] = remoteOutput
        .split('\n')
        .filter(Boolean)
        .map((name) => ({
          name,
          type: 'REMOTE',
          isCurrent: false,
        }));

      return [...localBranches, ...remoteBranches];
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to retrieve Git branches.',
      );
    }
  }

  commits(projectId: number) {
    return `This action returns a #${projectId} git`;
  }

  private async ensureProjectDirectory(path: string): Promise<void> {
    try {
      const directory = await stat(path);

      if (!directory.isDirectory()) {
        throw new NotFoundException(
          'The registered project path is not a directory.',
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      const code = (error as NodeJS.ErrnoException).code;

      if (code === 'ENOENT' || code === 'ENOTDIR') {
        throw new NotFoundException('The project directory does not exist.');
      }

      if (code === 'EACCES' || code === 'EPERM') {
        throw new ForbiddenException('Cannot access the project directory.');
      }

      throw new InternalServerErrorException(
        'Failed to access the project directory.',
      );
    }
  }

  private async ensureGitRepository(path: string): Promise<void> {
    try {
      await this.runGit(['rev-parse', '--is-inside-work-tree'], path);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if (this.getStderr(error).includes('not a git repository')) {
        throw new ConflictException('The project is not a Git repository.');
      }

      throw new InternalServerErrorException('Failed to check Git repository.');
    }
  }

  private parseStatus(output: string) {
    const records = output.split('\0').filter(Boolean);

    const branchInfo = records.shift() ?? '';
    const branchDetails = branchInfo.replace(/^## /, '');

    const isDetached =
      branchDetails.startsWith('HEAD') ||
      branchDetails.includes('(no branch)') ||
      branchDetails.includes('(detached');

    const branch = isDetached
      ? null
      : branchDetails
          .replace(/^No commits yet on /, '')
          .split('...')[0]
          .split(' ')[0];

    const ahead = Number(branchDetails.match(/\bahead (\d+)\b/i)?.[1] ?? 0);

    const behind = Number(branchDetails.match(/\bbehind (\d+)\b/i)?.[1] ?? 0);

    const files: TGitFile[] = [];

    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const status = record.slice(0, 2);
      const path = record.slice(3);

      const isRenameOrCopy = status.includes('R') || status.includes('C');

      if (isRenameOrCopy) {
        const originalPath = records[++i];

        files.push({
          status,
          path,
          originalPath,
        });

        continue;
      }

      files.push({ status, path });
    }

    return {
      isGitRepository: true,
      branch,
      isDetached,
      isClean: files.length === 0,
      ahead,
      behind,
      files,
    };
  }

  private getStderr(error: unknown): string {
    if (
      typeof error === 'object' &&
      error !== null &&
      'stderr' in error &&
      typeof error.stderr === 'string'
    ) {
      return error.stderr;
    }

    return '';
  }

  private runGit(args: string[], cwd: string): Promise<string> {
    return new Promise((resolve, reject) => {
      execFile(
        'git',
        args,
        {
          cwd,
          encoding: 'utf8',
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
              // The directory might have disappeared after our initial check.
              void this.ensureProjectDirectory(cwd).then(() => {
                reject(
                  new ServiceUnavailableException(
                    'Git is not installed or is not available in PATH.',
                  ),
                );
              }, reject);

              return;
            }

            Object.assign(error, { stderr });
            reject(error);
            return;
          }

          resolve(stdout);
        },
      );
    });
  }
}
