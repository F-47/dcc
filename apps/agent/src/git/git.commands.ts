import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { errorCodeOf, pathExists } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';
import { safeGitEnv } from './safe-git-config.js';

const GIT_TIMEOUT_MS = 30_000;

@Injectable()
export class GitCommands {
  private program: Promise<string> | null = null;

  async run(args: string[], cwd: string): Promise<string> {
    try {
      this.program ??= findGitProgram();

      const git = await this.program;

      return await runTool(git, args, {
        cwd,
        timeout: GIT_TIMEOUT_MS,
        env: await safeGitEnv(git, args, cwd),
      });
    } catch (error) {
      if (errorCodeOf(error) === 'ENOENT') {
        this.program = null;

        throw new ServiceUnavailableException(
          'Git is not installed or is not available in PATH.',
        );
      }

      throw error;
    }
  }

  getStderr(error: unknown): string {
    const { stderr } = (error ?? {}) as { stderr?: unknown };

    return typeof stderr === 'string' ? stderr : '';
  }

  async ensureProjectDirectory(path: string): Promise<void> {
    const directory = await stat(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
        throw new NotFoundException('The project directory does not exist.');
      }

      if (error.code === 'EACCES' || error.code === 'EPERM') {
        throw new ForbiddenException('Cannot access the project directory.');
      }

      throw error;
    });

    if (!directory.isDirectory()) {
      throw new NotFoundException(
        'The registered project path is not a directory.',
      );
    }
  }
}

// On Windows, the git.exe in PATH only starts the real one, which adds about 15ms to every command.
async function findGitProgram(): Promise<string> {
  if (process.platform !== 'win32') return 'git';

  const execPath = await runTool('git', ['--exec-path']).catch(() => null);
  if (!execPath) return 'git';

  const program = join(execPath.trim(), '..', '..', 'bin', 'git.exe');

  return (await pathExists(program)) ? program : 'git';
}
