import type { TGitAccountKey } from '@deveye/shared';
import { chmod, mkdir, rmdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { runTool } from '../../common/run-tool.js';

const SYSTEM_SID = 'S-1-5-18';
const FULL_ACCESS = '(OI)(CI)F';

export function sshDirectory() {
  return join(homedir(), '.ssh');
}

// DevEye's own keys live apart from the user's, so it never has to change those.
export function devEyeKeyDirectory() {
  return join(sshDirectory(), 'deveye');
}

// A prefix for the files of one account.
export function keyFileName({ host, username }: TGitAccountKey) {
  return `${host.replace(':', '_')}-${username}`;
}

// Only the current user may read what is created in here.
export async function createKeyDirectory(): Promise<string> {
  const directory = devEyeKeyDirectory();

  await mkdir(sshDirectory(), { recursive: true, mode: 0o700 });

  const created = await mkdir(directory, { recursive: true, mode: 0o700 });

  if (process.platform !== 'win32') {
    await chmod(directory, 0o700);
  } else if (created !== undefined) {
    await restrictNewDirectory(directory);
  }

  return directory;
}

// Not every ssh-keygen on Windows restricts its files, so they inherit it from the directory.
async function restrictNewDirectory(directory: string) {
  try {
    // Git for Windows has another whoami, so Windows' own tools are called by their full path.
    const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
    const sid = /"(S-1-[\d-]+)"/.exec(
      await runTool(join(system32, 'whoami.exe'), [
        '/user',
        '/fo',
        'csv',
        '/nh',
      ]),
    )?.[1];

    if (!sid) throw new Error('The security ID of the user was not found');

    await runTool(join(system32, 'icacls.exe'), [
      directory,
      '/inheritance:r',
      '/grant:r',
      `*${sid}:${FULL_ACCESS}`,
      `*${SYSTEM_SID}:${FULL_ACCESS}`,
    ]);
  } catch (error) {
    // It is still empty, and an open directory must not be used the next time.
    await rmdir(directory);

    throw error;
  }
}
