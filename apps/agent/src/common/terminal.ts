import { BadRequestException } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { errorCodeOf } from './file-checks.js';

function launchDetached(file: string, args: string[], cwd: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(file, args, {
      cwd,
      detached: true,
      stdio: 'ignore',
      // cmd.exe and wt.exe parse their own command lines, so Node's quoting would break the user's command.
      windowsVerbatimArguments: true,
    });

    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

async function openWindowsTerminal(cwd: string, command: string) {
  try {
    // wt treats ";" as a separator between its own subcommands, even inside quotes.
    await launchDetached(
      'wt',
      ['-d', `"${cwd}"`, 'cmd', '/k', command].map((arg) =>
        arg.replaceAll(';', '\\;'),
      ),
      cwd,
    );
  } catch (error) {
    if (errorCodeOf(error) !== 'ENOENT') throw error;

    await launchDetached(
      'cmd',
      ['/c', 'start', '""', '/D', `"${cwd}"`, 'cmd', '/k', command],
      cwd,
    );
  }
}

export async function openTerminal(cwd: string, command: string) {
  const isFolder = await stat(cwd).then(
    (info) => info.isDirectory(),
    () => false,
  );

  if (!isFolder) {
    throw new BadRequestException(`Folder "${cwd}" does not exist`);
  }

  if (process.platform !== 'win32') {
    throw new BadRequestException(
      'Opening a terminal window is only supported on Windows for now',
    );
  }

  await openWindowsTerminal(cwd, command);
}
