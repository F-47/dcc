import { ConflictException } from '@nestjs/common';
import { runTool } from '../common/run-tool.js';

const TIMEOUT_MS = 20_000;

// Nothing but a program called ssh, which is what understands the options DCC adds.
const PLAIN_SSH =
  /^(?:"(?:[^"]*[\\/])?ssh(?:\.exe)?"|'(?:[^']*[\\/])?ssh(?:\.exe)?'|(?:[^\s"']*[\\/])?ssh(?:\.exe)?)$/i;

type TSshResult = { isSuccess: boolean; output: string };

// The SSH program Git uses on this computer, so a project that is given options still uses it.
export async function findSshCommand(): Promise<string> {
  const configured =
    process.env.GIT_SSH_COMMAND ||
    process.env.GIT_SSH ||
    (await readGlobalSshCommand()) ||
    'ssh';

  if (!PLAIN_SSH.test(configured)) {
    throw new ConflictException(
      'Git on this computer uses its own SSH command, so DCC cannot choose the SSH key.',
    );
  }

  return configured;
}

export async function runSsh(args: string[]): Promise<TSshResult> {
  return runInGit(`${await findSshCommand()} ${args.map(quote).join(' ')}`);
}

export function runSshKeyscan(args: string[]): Promise<TSshResult> {
  return runInGit(`ssh-keyscan ${args.map(quote).join(' ')}`);
}

export function quote(text: string) {
  return `'${text.replaceAll("'", "'\\''")}'`;
}

// An alias runs where Git runs SSH itself, so it is the same program and reads the same files.
async function runInGit(command: string): Promise<TSshResult> {
  try {
    const output = await runTool(
      'git',
      ['-c', `alias.dcc-ssh=!${command}`, 'dcc-ssh'],
      { timeout: TIMEOUT_MS },
    );

    return { isSuccess: true, output };
  } catch (error) {
    const { code, stdout, stderr } = error as {
      code?: unknown;
      stdout?: string;
      stderr?: string;
    };

    // Some sites greet and still exit with an error. Without output, SSH itself did not run.
    if (typeof code !== 'number' && !stderr) throw error;

    return { isSuccess: false, output: `${stdout ?? ''}${stderr ?? ''}` };
  }
}

async function readGlobalSshCommand(): Promise<string | null> {
  try {
    const value = await runTool('git', [
      'config',
      '--global',
      '--includes',
      '--get',
      'core.sshCommand',
    ]);

    return value.trim() || null;
  } catch (error) {
    if ((error as { code?: unknown }).code === 1) return null;

    throw error;
  }
}
