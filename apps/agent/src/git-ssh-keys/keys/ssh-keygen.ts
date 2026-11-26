import { ServiceUnavailableException } from '@nestjs/common';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { findExecutable, runTool } from '../../common/run-tool.js';

const TIMEOUT_MS = 10_000;

export async function runSshKeygen(args: string[]): Promise<string> {
  const command =
    (await findExecutable('ssh-keygen')) ?? (await findInGitForWindows());

  if (!command) {
    throw new ServiceUnavailableException(
      'OpenSSH is not installed or is not available in PATH.',
    );
  }

  return runTool(command, args, { timeout: TIMEOUT_MS });
}

// Git for Windows brings OpenSSH, usually without adding it to PATH.
async function findInGitForWindows(): Promise<string | null> {
  if (process.platform !== 'win32') return null;

  const gitCore = (await runTool('git', ['--exec-path'])).trim();
  const path = resolve(gitCore, '../../../usr/bin/ssh-keygen.exe');

  return access(path).then(
    () => path,
    () => null,
  );
}
