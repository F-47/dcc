import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { GitCommands } from './git.commands.js';
import { GitService } from './git.service.js';

vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
  access: vi.fn(() => Promise.reject(new Error('ENOENT'))),
}));

type TGitMockResult =
  | string
  | {
      error: Error;
      stderr?: string;
    };

describe('GitService', () => {
  let service: GitService;

  const projectsService = {
    findOne: vi.fn(),
  };

  const gitCommands = {
    run: vi.fn<(args: string[], cwd: string) => Promise<string>>(),
    getStderr: vi.fn<(error: unknown) => string>(),
    ensureProjectDirectory: vi.fn<(path: string) => Promise<void>>(),
  };

  const mockedStat = vi.mocked(stat);

  const projectPath = '/projects/test-project';

  const mockGitSequence = (...results: TGitMockResult[]) => {
    gitCommands.run.mockReset();
    gitCommands.getStderr.mockReset();

    results.forEach((result) => {
      if (typeof result === 'string') {
        gitCommands.run.mockResolvedValueOnce(result);
        return;
      }

      gitCommands.run.mockRejectedValueOnce(result.error);
      gitCommands.getStderr.mockReturnValueOnce(result.stderr ?? '');
    });
  };

  const repositoryValidation = () => 'true\n';

  beforeEach(() => {
    vi.clearAllMocks();

    projectsService.findOne.mockResolvedValue({
      id: 1,
      path: projectPath,
    });

    gitCommands.ensureProjectDirectory.mockReset();
    gitCommands.ensureProjectDirectory.mockResolvedValue(undefined);

    service = new GitService(
      projectsService as unknown as ProjectsService,
      gitCommands as unknown as GitCommands,
    );
  });

  describe('status', () => {
    it('should return isGitRepository false when the project is not a Git repository', async () => {
      mockGitSequence({
        error: new Error('Git command failed'),
        stderr: 'fatal: not a git repository',
      });

      await expect(service.status(1)).resolves.toEqual({
        isGitRepository: false,
        branch: null,
        isDetached: false,
        isClean: null,
        ahead: 0,
        behind: 0,
        files: [],
      });

      expect(projectsService.findOne).toHaveBeenCalledWith(1);
      expect(gitCommands.run).toHaveBeenCalledTimes(1);
    });

    it('should return a clean repository status', async () => {
      mockGitSequence(repositoryValidation(), '## main\0');

      await expect(service.status(1)).resolves.toEqual({
        isGitRepository: true,
        branch: 'main',
        isDetached: false,
        isClean: true,
        ahead: 0,
        behind: 0,
        files: [],
      });

      expect(gitCommands.run).toHaveBeenCalledTimes(2);
    });

    it('should parse modified, added, deleted, and renamed files', async () => {
      mockGitSequence(
        repositoryValidation(),
        [
          '## main...origin/main [ahead 2, behind 1]',
          ' M src/modified.ts',
          'A  src/added.ts',
          ' D src/deleted.ts',
          'R  src/new-name.ts',
          'src/old-name.ts',
          '',
        ].join('\0'),
      );

      await expect(service.status(1)).resolves.toEqual({
        isGitRepository: true,
        branch: 'main',
        isDetached: false,
        isClean: false,
        ahead: 2,
        behind: 1,
        files: [
          {
            status: ' M',
            path: 'src/modified.ts',
          },
          {
            status: 'A ',
            path: 'src/added.ts',
          },
          {
            status: ' D',
            path: 'src/deleted.ts',
          },
          {
            status: 'R ',
            path: 'src/new-name.ts',
            originalPath: 'src/old-name.ts',
          },
        ],
      });
    });

    it('should handle detached HEAD', async () => {
      mockGitSequence(repositoryValidation(), '## HEAD (no branch)\0');

      await expect(service.status(1)).resolves.toEqual({
        isGitRepository: true,
        branch: null,
        isDetached: true,
        isClean: true,
        ahead: 0,
        behind: 0,
        files: [],
      });
    });

    it('should preserve HttpException when Git is unavailable', async () => {
      mockGitSequence({
        error: new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      });

      await expect(service.status(1)).rejects.toThrow(
        new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      );
    });

    it('should throw InternalServerErrorException when checking the repository fails unexpectedly', async () => {
      mockGitSequence({
        error: new Error('Git command failed'),
        stderr: 'fatal: unexpected Git error',
      });

      await expect(service.status(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to check Git repository.'),
      );
    });

    it('should throw InternalServerErrorException when retrieving Git status fails unexpectedly', async () => {
      mockGitSequence(repositoryValidation(), {
        error: new Error('Git command failed'),
        stderr: 'fatal: unexpected Git error',
      });

      await expect(service.status(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to retrieve Git status.'),
      );

      expect(gitCommands.run).toHaveBeenCalledTimes(2);
    });
  });

  describe('branches', () => {
    it('should return local and remote branches with the current branch marked', async () => {
      mockGitSequence(
        repositoryValidation(),
        'main\ndevelop\nfeature/auth\n',
        'origin/main\norigin/develop\n',
        'develop\n',
      );

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'main',
          type: 'LOCAL',
          isCurrent: false,
        },
        {
          name: 'develop',
          type: 'LOCAL',
          isCurrent: true,
        },
        {
          name: 'feature/auth',
          type: 'LOCAL',
          isCurrent: false,
        },
        {
          name: 'origin/main',
          type: 'REMOTE',
          isCurrent: false,
        },
        {
          name: 'origin/develop',
          type: 'REMOTE',
          isCurrent: false,
        },
      ]);

      expect(projectsService.findOne).toHaveBeenCalledWith(1);
      expect(gitCommands.run).toHaveBeenCalledTimes(4);
    });

    it('should return an empty array when the repository has no branches', async () => {
      mockGitSequence(repositoryValidation(), '', '', '');

      await expect(service.branches(1)).resolves.toEqual([]);
    });

    it('should return local branches when there are no remote branches', async () => {
      mockGitSequence(repositoryValidation(), 'main\n', '', 'main\n');

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'main',
          type: 'LOCAL',
          isCurrent: true,
        },
      ]);
    });

    it('should return remote branches when there are no local branches', async () => {
      mockGitSequence(repositoryValidation(), '', 'origin/main\n', '');

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'origin/main',
          type: 'REMOTE',
          isCurrent: false,
        },
      ]);
    });

    it('should mark no branch as current when HEAD is detached', async () => {
      mockGitSequence(repositoryValidation(), 'main\n', '', '');

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'main',
          type: 'LOCAL',
          isCurrent: false,
        },
      ]);
    });

    it('should throw ConflictException when the project is not a Git repository', async () => {
      mockGitSequence({
        error: new Error('Git command failed'),
        stderr: 'fatal: not a git repository',
      });

      await expect(service.branches(1)).rejects.toThrow(
        new ConflictException('The project is not a Git repository.'),
      );

      expect(gitCommands.run).toHaveBeenCalledTimes(1);
    });

    it('should preserve HttpException when Git is unavailable', async () => {
      mockGitSequence({
        error: new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      });

      await expect(service.branches(1)).rejects.toThrow(
        new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      );
    });

    it('should throw InternalServerErrorException when checking the repository fails unexpectedly', async () => {
      mockGitSequence({
        error: new Error('Git command failed'),
        stderr: 'fatal: unexpected Git error',
      });

      await expect(service.branches(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to check Git repository.'),
      );
    });

    it('should throw InternalServerErrorException when retrieving branches fails unexpectedly', async () => {
      mockGitSequence(repositoryValidation(), {
        error: new Error('Git command failed'),
        stderr: 'fatal: unexpected Git error',
      });

      await expect(service.branches(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to retrieve Git branches.'),
      );
    });
  });

  describe('commits', () => {
    const createCommitRecord = (
      hash: string,
      shortHash: string,
      message: string,
      author: string,
      authorEmail: string,
      date: string,
    ) =>
      `\x1e${hash}\0${shortHash}\0${message}\0${author}\0${authorEmail}\0${date}\n`;

    it('should return paginated commits', async () => {
      const firstCommit = createCommitRecord(
        'abc123456789',
        'abc1234',
        'Add Git integration',
        'Fares',
        'fares@example.com',
        '2026-11-11T10:00:00+02:00',
      );

      const secondCommit = createCommitRecord(
        'def456789012',
        'def4567',
        'Add commit pagination',
        'Fares',
        'fares@example.com',
        '2026-11-10T10:00:00+02:00',
      );

      mockGitSequence(repositoryValidation(), firstCommit + secondCommit);

      await expect(
        service.commits(1, { limit: 1, offset: 0 }),
      ).resolves.toEqual({
        items: [
          {
            hash: 'abc123456789',
            shortHash: 'abc1234',
            message: 'Add Git integration',
            author: 'Fares',
            authorEmail: 'fares@example.com',
            date: '2026-11-11T10:00:00+02:00',
          },
        ],
        pagination: {
          limit: 1,
          offset: 0,
          hasMore: true,
        },
      });

      expect(gitCommands.run).toHaveBeenCalledTimes(2);
    });

    it('should use HEAD when no branch is specified', async () => {
      mockGitSequence(repositoryValidation(), '');

      await expect(
        service.commits(1, { limit: 20, offset: 0 }),
      ).resolves.toEqual({
        items: [],
        pagination: {
          limit: 20,
          offset: 0,
          hasMore: false,
        },
      });
    });

    it('should filter commits by local branch', async () => {
      const commit = createCommitRecord(
        'abc123456789',
        'abc1234',
        'Feature commit',
        'Fares',
        'fares@example.com',
        '2026-11-11T10:00:00+02:00',
      );

      mockGitSequence(repositoryValidation(), '', 'abc123456789\n', commit);

      await expect(
        service.commits(1, {
          limit: 20,
          offset: 0,
          branch: 'develop',
        }),
      ).resolves.toMatchObject({
        items: [
          {
            hash: 'abc123456789',
            message: 'Feature commit',
          },
        ],
        pagination: {
          limit: 20,
          offset: 0,
          hasMore: false,
        },
      });

      expect(gitCommands.run).toHaveBeenCalledTimes(4);
    });

    it('should throw NotFoundException when the branch does not exist', async () => {
      mockGitSequence(repositoryValidation(), '', {
        error: new Error('Git command failed'),
        stderr: 'fatal: Needed a single revision',
      });

      await expect(
        service.commits(1, {
          limit: 20,
          offset: 0,
          branch: 'missing-branch',
        }),
      ).rejects.toThrow(
        new NotFoundException('Git branch "missing-branch" was not found.'),
      );
    });

    it('should throw NotFoundException when the branch name is invalid', async () => {
      mockGitSequence(repositoryValidation(), {
        error: new Error('Git command failed'),
        stderr: 'fatal: invalid branch name',
      });

      await expect(
        service.commits(1, {
          limit: 20,
          offset: 0,
          branch: 'invalid branch',
        }),
      ).rejects.toThrow(
        new NotFoundException('Git branch "invalid branch" was not found.'),
      );

      expect(gitCommands.run).toHaveBeenCalledTimes(2);
    });

    it('should throw InternalServerErrorException when Git returns malformed commit output', async () => {
      mockGitSequence(
        repositoryValidation(),
        '\x1eabc123\0abc1234\0Incomplete commit',
      );

      await expect(
        service.commits(1, { limit: 20, offset: 0 }),
      ).rejects.toThrow(
        new InternalServerErrorException('Failed to retrieve Git commits.'),
      );
    });

    it('should throw InternalServerErrorException when retrieving commits fails unexpectedly', async () => {
      mockGitSequence(repositoryValidation(), {
        error: new Error('Git command failed'),
        stderr: 'fatal: unexpected Git error',
      });

      await expect(
        service.commits(1, { limit: 20, offset: 0 }),
      ).rejects.toThrow(
        new InternalServerErrorException('Failed to retrieve Git commits.'),
      );
    });
  });
});
