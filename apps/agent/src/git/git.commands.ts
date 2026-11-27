import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { promisify } from 'node:util';
import { errorCodeOf } from '../common/file-checks.js';

const execFileAsync = promisify(execFile);

@Injectable()
export class GitCommands {
  async run(args: string[], cwd: string): Promise<string> {
    try {
      const { stdout } = await execFileAsync('git', args, {
        cwd,
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: 1024 * 1024,
      });

      return stdout;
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
