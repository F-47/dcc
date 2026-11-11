import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';

@Injectable()
export class GitCommands {
  async run(args: string[], cwd: string): Promise<string> {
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

  getStderr(error: unknown): string {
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

  async ensureProjectDirectory(path: string): Promise<void> {
    try {
      const directory = await stat(path);

      if (!directory.isDirectory()) {
        throw new NotFoundException(
          'The registered project path is not a directory.',
        );
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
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
}
