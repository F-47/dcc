import type { TAliasShell, TAliasShellId } from '@deveye/shared';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DATA_FOLDER } from '../common/data-folder.js';
import { pathExists } from '../common/file-checks.js';
import { findExecutable, runTool } from '../common/run-tool.js';

export const ALIASES_FOLDER = join(DATA_FOLDER, 'aliases');

export type TShellTarget = Omit<TAliasShell, 'isOn' | 'isCurrent'>;

const CMD: TShellTarget = {
  id: 'cmd',
  name: 'cmd',
  profile: null,
  script: join(ALIASES_FOLDER, 'bin'),
  isBlocked: false,
};

export async function findShellTargets(): Promise<TShellTarget[]> {
  const isWindows = process.platform === 'win32';
  const targets = await Promise.all([
    findPowerShell('pwsh', isWindows ? 'PowerShell 7' : 'PowerShell'),
    ...(isWindows
      ? [findPowerShell('powershell', 'Windows PowerShell'), CMD, findGitBash()]
      : [
          findUnixShell('bash', join(homedir(), '.bashrc')),
          findUnixShell(
            'zsh',
            join(process.env.ZDOTDIR || homedir(), '.zshrc'),
          ),
          findFish(),
        ]),
  ]);

  return targets.filter((target) => target !== null);
}

const powerShells = new Map<TAliasShellId, TShellTarget>();

// Only PowerShell knows where its profile is: Documents may live in OneDrive.
async function findPowerShell(
  id: 'pwsh' | 'powershell',
  name: string,
): Promise<TShellTarget | null> {
  const known = powerShells.get(id);
  if (known) return known;

  const path = await findExecutable(id);
  if (!path) return null;

  const output = await runTool(
    path,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '[Console]::OutputEncoding = [Text.Encoding]::UTF8; $PROFILE.CurrentUserAllHosts; Get-ExecutionPolicy',
    ],
    // Started from another PowerShell, DevEye inherits its modules and policy, which break or change the answer.
    {
      timeout: 20_000,
      env: { PSModulePath: undefined, PSExecutionPolicyPreference: undefined },
    },
  ).catch(() => null);
  const [profile, policy] = output?.trim().split(/\r?\n/) ?? [];
  if (!profile || !policy) return null;

  const target = {
    id,
    name,
    profile,
    script: join(ALIASES_FOLDER, `${id}.ps1`),
    isBlocked: ['Restricted', 'AllSigned'].includes(policy),
  };
  if (!target.isBlocked) powerShells.set(id, target);

  return target;
}

// The bash on PATH may belong to WSL, which has another home folder.
async function findGitBash(): Promise<TShellTarget | null> {
  const git = await findExecutable('git');
  if (!git) return null;

  const folders = [join(dirname(git), '..'), join(dirname(git), '..', '..')];
  const found = await Promise.all(
    folders.map((folder) => pathExists(join(folder, 'bin', 'bash.exe'))),
  );

  return found.includes(true)
    ? toUnixTarget('bash', 'Git Bash', join(homedir(), '.bashrc'))
    : null;
}

async function findUnixShell(
  id: 'bash' | 'zsh',
  profile: string,
): Promise<TShellTarget | null> {
  return (await findExecutable(id)) ? toUnixTarget(id, id, profile) : null;
}

function toUnixTarget(
  id: 'bash' | 'zsh',
  name: string,
  profile: string,
): TShellTarget {
  const script = join(ALIASES_FOLDER, `${id}.sh`);
  return { id, name, profile, script, isBlocked: false };
}

async function findFish(): Promise<TShellTarget | null> {
  if (!(await findExecutable('fish'))) return null;

  const config = process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
  return {
    id: 'fish',
    name: 'fish',
    profile: null,
    script: join(config, 'fish', 'conf.d', 'deveye-aliases.fish'),
    isBlocked: false,
  };
}
