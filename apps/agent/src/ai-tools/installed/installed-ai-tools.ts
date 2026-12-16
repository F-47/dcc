import type { TAiTool } from '@dcc/shared';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pathExists } from '../../common/file-checks.js';
import { findPathFolders } from '../../common/run-tool.js';
import { FileCache } from '../file-cache.js';
import {
  installFor,
  KNOWN_AI_TOOLS,
  type TKnownAiTool,
} from './known-ai-tools.js';
import { findUninstallCommand } from './uninstall-command.js';

const execFileAsync = promisify(execFile);

const VERSION_TIMEOUT_MS = 10_000;
const VERSION_PATTERN = /\d+\.\d+\.\d+[\w.+-]*/;

const versions = new FileCache<string | null>(null);

export function findAiTools(): Promise<TAiTool[]> {
  return Promise.all(KNOWN_AI_TOOLS.map(detect));
}

async function detect(tool: TKnownAiTool): Promise<TAiTool> {
  const path = await findCommand(tool.command);
  const uninstall = path ? await findUninstallCommand(tool.id, path) : null;

  return {
    id: tool.id,
    name: tool.name,
    command: tool.command,
    installed: path !== null,
    version: path
      ? await versions.read(path, readVersion).catch(() => null)
      : null,
    path,
    installCommand: installFor(tool).shown,
    uninstallCommand: uninstall?.shown ?? null,
    docsUrl: tool.docsUrl,
  };
}

export async function findCommand(command: string): Promise<string | null> {
  const fileNames =
    process.platform === 'win32'
      ? [`${command}.exe`, `${command}.cmd`]
      : [command];

  for (const folder of findPathFolders()) {
    for (const fileName of fileNames) {
      const path = join(folder, fileName);

      if (await pathExists(path)) return path;
    }
  }

  return null;
}

async function readVersion(path: string): Promise<string | null> {
  const stdout = await runAiTool(path, ['--version'], VERSION_TIMEOUT_MS);

  return stdout.match(VERSION_PATTERN)?.[0] ?? null;
}

export async function runAiTool(
  path: string,
  args: string[],
  timeout: number,
): Promise<string> {
  // Windows only runs .cmd shims through a shell, which needs the path quoted.
  const needsShell = /\.cmd$/i.test(path);
  const { stdout } = await execFileAsync(
    needsShell ? `"${path}"` : path,
    args,
    {
      encoding: 'utf8',
      timeout,
      windowsHide: true,
      shell: needsShell,
    },
  );

  return stdout;
}
