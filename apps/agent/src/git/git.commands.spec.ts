import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GitCommands } from './git.commands.js';

vi.mock('node:child_process', () => ({
  execFile: vi.fn(),
}));

vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
}));

const mockedExecFile = vi.mocked(execFile);
const mockedStat = vi.mocked(stat);

const projectPath = '/projects/test-project';

const createFsError = (code: string): NodeJS.ErrnoException =>
  Object.assign(new Error(code), { code });

const createGitError = (
  message: string,
  stderr = '',
): Error & { stderr: string } => Object.assign(new Error(message), { stderr });

describe('GitCommands', () => {
  let gitCommands: GitCommands;

  beforeEach(() => {
    vi.clearAllMocks();

    gitCommands = new GitCommands();
  });

  const mockExecFileSuccess = (stdout: string) => {
    mockedExecFile.mockImplementation(((...args: unknown[]) => {
      const callback = args[args.length - 1] as (
        error: Error | null,
        stdout: string,
        stderr: string,
      ) => void;

      callback(null, stdout, '');

      return {} as ReturnType<typeof execFile>;
    }) as typeof execFile);
  };

  const mockExecFileFailure = (error: Error, stderr = '') => {
    mockedExecFile.mockImplementation(((...args: unknown[]) => {
      const callback = args[args.length - 1] as (
        error: Error | null,
        stdout: string,
        stderr: string,
      ) => void;

      callback(error, '', stderr);

      return {} as ReturnType<typeof execFile>;
    }) as typeof execFile);
  };

  describe('run', () => {
    it('should execute a Git command and return stdout', async () => {
      mockExecFileSuccess('main\n');

      await expect(
        gitCommands.run(['branch', '--show-current'], projectPath),
      ).resolves.toBe('main\n');

      expect(mockedExecFile).toHaveBeenCalledWith(
        'git',
        ['branch', '--show-current'],
        {
          cwd: projectPath,
          encoding: 'utf8',
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        },
        expect.any(Function),
      );
    });

    it('should throw ServiceUnavailableException when Git is unavailable', async () => {
      mockedStat.mockResolvedValue({
        isDirectory: () => true,
      } as Awaited<ReturnType<typeof stat>>);

      mockExecFileFailure(createFsError('ENOENT'));

      await expect(gitCommands.run(['status'], projectPath)).rejects.toThrow(
        new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        ),
      );
    });

    it('should throw NotFoundException when Git is unavailable and the project directory does not exist', async () => {
      mockedStat.mockRejectedValue(createFsError('ENOENT'));

      mockExecFileFailure(createFsError('ENOENT'));

      await expect(gitCommands.run(['status'], projectPath)).rejects.toThrow(
        new NotFoundException('The project directory does not exist.'),
      );
    });

    it('should attach stderr to Git execution errors', async () => {
      mockExecFileFailure(
        new Error('Command failed'),
        'fatal: not a git repository',
      );

      await expect(
        gitCommands.run(['status'], projectPath),
      ).rejects.toMatchObject({
        stderr: 'fatal: not a git repository',
      });
    });
  });

  describe('getStderr', () => {
    it('should return stderr from a Git error', () => {
      const error = createGitError(
        'Command failed',
        'fatal: not a git repository',
      );

      expect(gitCommands.getStderr(error)).toBe('fatal: not a git repository');
    });

    it('should return an empty string when stderr is missing', () => {
      expect(gitCommands.getStderr(new Error('Command failed'))).toBe('');
    });

    it('should return an empty string when stderr is not a string', () => {
      expect(
        gitCommands.getStderr({
          stderr: 123,
        }),
      ).toBe('');
    });

    it('should return an empty string for null', () => {
      expect(gitCommands.getStderr(null)).toBe('');
    });
  });

  describe('ensureProjectDirectory', () => {
    const ensureProjectDirectory = (path = projectPath) =>
      gitCommands.ensureProjectDirectory(path);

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
});
