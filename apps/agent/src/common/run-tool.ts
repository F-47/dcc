import { execFile } from 'node:child_process';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { pathExists } from './file-checks.js';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT_BYTES = 20_000_000;

// Keeps Git and its helpers from opening a prompt or window the user did not ask for.
const NON_INTERACTIVE_ENV = {
  GCM_INTERACTIVE: 'never',
  GH_PROMPT_DISABLED: '1',
  GIT_ASKPASS: '',
  GIT_TERMINAL_PROMPT: '0',
  SSH_ASKPASS: '',
};

export async function runTool(
  command: string,
  args: string[],
  {
    cwd = homedir(),
    timeout = 5_000,
    env = {},
  }: {
    cwd?: string;
    timeout?: number;
    env?: NodeJS.ProcessEnv;
  } = {},
) {
  const { stdout } = await execFileAsync(command, args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    timeout,
    maxBuffer: MAX_OUTPUT_BYTES,
    env: { ...process.env, ...NON_INTERACTIVE_ENV, ...env },
  });

  return stdout;
}

// Git may run from an app with a shorter PATH, so helpers need the full path of a tool.
export async function findExecutable(name: string): Promise<string | null> {
  const fileNames =
    process.platform === 'win32' ? [`${name}.exe`, name] : [name];

  for (const directory of findPathFolders()) {
    for (const fileName of fileNames) {
      const path = join(directory, fileName);
      if (await pathExists(path)) return path.replaceAll('\\', '/');
    }
  }

  return null;
}

function folderKey(folder: string): string {
  const resolved = resolve(folder);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function findPathFolders(): string[] {
  const seen = new Set<string>();

  return (process.env.PATH ?? '')
    .split(delimiter)
    .filter(isAbsolute)
    .filter((folder) => {
      const key = folderKey(folder);
      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    });
}

export function shellQuote(text: string) {
  return `'${text.replaceAll("'", "'\\''")}'`;
}
