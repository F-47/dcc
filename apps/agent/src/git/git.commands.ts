import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { errorCodeOf } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';

const GIT_TIMEOUT_MS = 30_000;

@Injectable()
export class GitCommands {
  async run(args: string[], cwd: string): Promise<string> {
    try {
      return await runTool('git', args, { cwd, timeout: GIT_TIMEOUT_MS });
    } catch (error) {
      if (errorCodeOf(error) === 'ENOENT') {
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
