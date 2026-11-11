import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  ConflictException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { GitService } from './git.service.js';

type TExecFileCallback = (
  error: NodeJS.ErrnoException | null,
  stdout: string,
  stderr: string,
) => void;

type TGitExecutionResult = {
  error?: NodeJS.ErrnoException | null;
  stdout?: string;
  stderr?: string;
};

vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
}));

vi.mock('node:child_process', () => ({
  execFile: vi.fn(),
}));

describe('GitService', () => {
  let service: GitService;

  const projectsService = {
    findOne: vi.fn(),
  };

  const mockedStat = vi.mocked(stat);
  const mockedExecFile = vi.mocked(execFile);

  const projectPath = '/projects/test-project';

  const privateService = () =>
    service as unknown as {
      ensureProjectDirectory(path: string): Promise<void>;
      runGit(args: string[], cwd: string): Promise<string>;
    };

  const createFsError = (code: string): NodeJS.ErrnoException =>
    Object.assign(new Error(`Filesystem error: ${code}`), { code });

  beforeEach(() => {
    vi.clearAllMocks();

    projectsService.findOne.mockResolvedValue({
      id: 1,
      path: projectPath,
    });

    service = new GitService(projectsService as unknown as ProjectsService);
  });

  const mockGitSequence = (...results: TGitExecutionResult[]) => {
    mockedExecFile.mockImplementation(((...args: unknown[]) => {
      const callback = args[3] as TExecFileCallback;
      const result = results.shift();

      if (!result) {
        throw new Error('Unexpected Git execution.');
      }

      callback(result.error ?? null, result.stdout ?? '', result.stderr ?? '');

      return undefined;
    }) as unknown as typeof execFile);
  };

  const mockProjectDirectory = () => {
    mockedStat.mockResolvedValue({
      isDirectory: () => true,
    } as Awaited<ReturnType<typeof stat>>);
  };

  const mockGitCommands = (outputs: Record<string, TGitExecutionResult>) => {
    mockedExecFile.mockImplementation(((...args: unknown[]) => {
      const gitArgs = args[1] as string[];
      const callback = args[3] as TExecFileCallback;
      const key = gitArgs.join(' ');
      const result = outputs[key];

      if (!result) {
        throw new Error(`Unexpected Git execution: ${key}`);
      }

      callback(result.error ?? null, result.stdout ?? '', result.stderr ?? '');

      return undefined;
    }) as unknown as typeof execFile);
  };

  describe('status', () => {
    beforeEach(() => {
      mockProjectDirectory();
    });

    it('should return isGitRepository false when the project is not a Git repository', async () => {
      mockGitSequence({
        error: Object.assign(new Error('Git command failed'), {
          code: '128',
        }),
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
      expect(mockedExecFile).toHaveBeenCalledTimes(1);
    });

    it('should return a clean repository status', async () => {
      mockGitSequence({ stdout: 'true\n' }, { stdout: '## main\0' });

      await expect(service.status(1)).resolves.toEqual({
        isGitRepository: true,
        branch: 'main',
        isDetached: false,
        isClean: true,
        ahead: 0,
        behind: 0,
        files: [],
      });

      expect(mockedExecFile).toHaveBeenCalledTimes(2);
    });

    it('should parse modified, added, deleted, and renamed files', async () => {
      mockGitSequence(
        { stdout: 'true\n' },
        {
          stdout: [
            '## main...origin/main [ahead 2, behind 1]',
            ' M src/modified.ts',
            'A  src/added.ts',
            ' D src/deleted.ts',
            'R  src/new-name.ts',
            'src/old-name.ts',
            '',
          ].join('\0'),
        },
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
      mockGitSequence(
        { stdout: 'true\n' },
        { stdout: '## HEAD (no branch)\0' },
      );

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
        error: createFsError('ENOENT'),
      });

      await expect(service.status(1)).rejects.toThrow(
        new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      );
    });

    it('should throw InternalServerErrorException when checking the repository fails unexpectedly', async () => {
      mockGitSequence({
        error: createFsError('128'),
        stderr: 'fatal: unexpected Git error',
      });

      await expect(service.status(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to check Git repository.'),
      );
    });

    it('should throw InternalServerErrorException when retrieving Git status fails unexpectedly', async () => {
      mockGitSequence(
        { stdout: 'true\n' },
        {
          error: createFsError('128'),
          stderr: 'fatal: unexpected Git error',
        },
      );

      await expect(service.status(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to retrieve Git status.'),
      );

      expect(mockedExecFile).toHaveBeenCalledTimes(2);
    });
  });

  describe('branches', () => {
    beforeEach(() => {
      mockProjectDirectory();
    });

    const repositoryValidation = {
      'rev-parse --is-inside-work-tree': {
        stdout: 'true\n',
      },
    };

    it('should return local and remote branches with the current branch marked', async () => {
      mockGitCommands({
        ...repositoryValidation,
        'for-each-ref --format=%(refname:short) refs/heads/': {
          stdout: 'main\ndevelop\nfeature/auth\n',
        },
        'for-each-ref --format=%(refname:short) refs/remotes/': {
          stdout: 'origin/main\norigin/develop\n',
        },
        'branch --show-current': {
          stdout: 'develop\n',
        },
      });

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
      expect(mockedExecFile).toHaveBeenCalledTimes(4);
    });

    it('should return an empty array when the repository has no branches', async () => {
      mockGitCommands({
        ...repositoryValidation,
        'for-each-ref --format=%(refname:short) refs/heads/': {},
        'for-each-ref --format=%(refname:short) refs/remotes/': {},
        'branch --show-current': {},
      });

      await expect(service.branches(1)).resolves.toEqual([]);
    });

    it('should return local branches when there are no remote branches', async () => {
      mockGitCommands({
        ...repositoryValidation,
        'for-each-ref --format=%(refname:short) refs/heads/': {
          stdout: 'main\n',
        },
        'for-each-ref --format=%(refname:short) refs/remotes/': {},
        'branch --show-current': {
          stdout: 'main\n',
        },
      });

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'main',
          type: 'LOCAL',
          isCurrent: true,
        },
      ]);
    });

    it('should return remote branches when there are no local branches', async () => {
      mockGitCommands({
        ...repositoryValidation,
        'for-each-ref --format=%(refname:short) refs/heads/': {},
        'for-each-ref --format=%(refname:short) refs/remotes/': {
          stdout: 'origin/main\n',
        },
        'branch --show-current': {},
      });

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'origin/main',
          type: 'REMOTE',
          isCurrent: false,
        },
      ]);
    });

    it('should mark no branch as current when HEAD is detached', async () => {
      mockGitCommands({
        ...repositoryValidation,
        'for-each-ref --format=%(refname:short) refs/heads/': {
          stdout: 'main\n',
        },
        'for-each-ref --format=%(refname:short) refs/remotes/': {},
        'branch --show-current': {},
      });

      await expect(service.branches(1)).resolves.toEqual([
        {
          name: 'main',
          type: 'LOCAL',
          isCurrent: false,
        },
      ]);
    });

    it('should throw ConflictException when the project is not a Git repository', async () => {
      mockGitCommands({
        'rev-parse --is-inside-work-tree': {
          error: Object.assign(new Error('Git command failed'), {
            code: '128',
          }),
          stderr: 'fatal: not a git repository',
        },
      });

      await expect(service.branches(1)).rejects.toThrow(
        new ConflictException('The project is not a Git repository.'),
      );

      expect(mockedExecFile).toHaveBeenCalledTimes(1);
    });

    it('should preserve HttpException when Git is unavailable', async () => {
      mockGitCommands({
        'rev-parse --is-inside-work-tree': {
          error: createFsError('ENOENT'),
        },
      });

      await expect(service.branches(1)).rejects.toThrow(
        new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      );
    });

    it('should throw InternalServerErrorException when checking the repository fails unexpectedly', async () => {
      mockGitCommands({
        'rev-parse --is-inside-work-tree': {
          error: createFsError('128'),
          stderr: 'fatal: unexpected Git error',
        },
      });

      await expect(service.branches(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to check Git repository.'),
      );
    });

    it('should throw InternalServerErrorException when retrieving branches fails unexpectedly', async () => {
      mockGitCommands({
        ...repositoryValidation,
        'for-each-ref --format=%(refname:short) refs/heads/': {
          error: createFsError('128'),
          stderr: 'fatal: unexpected Git error',
        },
        'for-each-ref --format=%(refname:short) refs/remotes/': {},
        'branch --show-current': {},
      });

      await expect(service.branches(1)).rejects.toThrow(
        new InternalServerErrorException('Failed to retrieve Git branches.'),
      );
    });
  });

  describe('ensureProjectDirectory', () => {
    const ensureProjectDirectory = (path = projectPath) =>
      privateService().ensureProjectDirectory(path);

    it('should resolve when the project path is a directory', async () => {
      mockedStat.mockResolvedValue({
        isDirectory: () => true,
      } as Awaited<ReturnType<typeof stat>>);

      await expect(ensureProjectDirectory()).resolves.toBeUndefined();

      expect(mockedStat).toHaveBeenCalledWith(projectPath);
    });

    it('should throw NotFoundException when the path is not a directory', async () => {
      mockedStat.mockResolvedValue({
        isDirectory: () => false,
      } as Awaited<ReturnType<typeof stat>>);

      await expect(ensureProjectDirectory()).rejects.toThrow(
        new NotFoundException(
          'The registered project path is not a directory.',
        ),
      );
    });

    it.each(['ENOENT', 'ENOTDIR'])(
      'should throw NotFoundException when stat returns %s',
      async (code) => {
        mockedStat.mockRejectedValue(createFsError(code));

        await expect(ensureProjectDirectory()).rejects.toThrow(
          new NotFoundException('The project directory does not exist.'),
        );
      },
    );

    it.each(['EACCES', 'EPERM'])(
      'should throw ForbiddenException when stat returns %s',
      async (code) => {
        mockedStat.mockRejectedValue(createFsError(code));

        await expect(ensureProjectDirectory()).rejects.toThrow(
          new ForbiddenException('Cannot access the project directory.'),
        );
      },
    );

    it('should throw InternalServerErrorException for unexpected filesystem errors', async () => {
      mockedStat.mockRejectedValue(new Error('Unexpected filesystem error'));

      await expect(ensureProjectDirectory()).rejects.toThrow(
        new InternalServerErrorException(
          'Failed to access the project directory.',
        ),
      );
    });
  });

  describe('runGit', () => {
    const runGit = (args: string[] = ['status']) =>
      privateService().runGit(args, projectPath);

    const mockGitExecution = (
      error: NodeJS.ErrnoException | null,
      stdout = '',
      stderr = '',
    ) => {
      mockedExecFile.mockImplementation(((...args: unknown[]) => {
        const callback = args[3] as TExecFileCallback;

        callback(error, stdout, stderr);

        return undefined;
      }) as unknown as typeof execFile);
    };

    it('should resolve with stdout when Git executes successfully', async () => {
      mockGitExecution(null, 'main\n');

      await expect(runGit(['branch', '--show-current'])).resolves.toBe(
        'main\n',
      );

      expect(mockedExecFile).toHaveBeenCalledWith(
        'git',
        ['branch', '--show-current'],
        expect.objectContaining({
          cwd: projectPath,
          encoding: 'utf8',
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        }),
        expect.any(Function),
      );
    });

    it('should throw ServiceUnavailableException when Git is missing', async () => {
      mockedStat.mockResolvedValue({
        isDirectory: () => true,
      } as Awaited<ReturnType<typeof stat>>);

      mockGitExecution(createFsError('ENOENT'));

      await expect(runGit()).rejects.toThrow(
        new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      );

      expect(mockedStat).toHaveBeenCalledWith(projectPath);
    });

    it('should throw NotFoundException when the project directory disappears before Git executes', async () => {
      mockedStat.mockRejectedValue(createFsError('ENOENT'));

      mockGitExecution(createFsError('ENOENT'));

      await expect(runGit()).rejects.toThrow(
        new NotFoundException('The project directory does not exist.'),
      );
    });

    it('should throw ForbiddenException when the project directory becomes inaccessible', async () => {
      mockedStat.mockRejectedValue(createFsError('EACCES'));

      mockGitExecution(createFsError('ENOENT'));

      await expect(runGit()).rejects.toThrow(
        new ForbiddenException('Cannot access the project directory.'),
      );
    });

    it('should reject with the original Git error and attach stderr', async () => {
      const gitError = Object.assign(new Error('Git command failed'), {
        code: '128',
      });

      mockGitExecution(gitError, '', 'fatal: repository error');

      await expect(runGit()).rejects.toMatchObject({
        message: 'Git command failed',
        code: '128',
        stderr: 'fatal: repository error',
      });
    });
  });
});
