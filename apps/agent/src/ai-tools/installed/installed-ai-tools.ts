import type { TAiTool } from '@deveye/shared';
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
  {
    input,
    ...options
  }: {
    cwd?: string;
    maxBuffer?: number;
    input?: string;
    env?: NodeJS.ProcessEnv;
  } = {},
): Promise<string> {
  // Windows only runs .cmd shims through a shell, which needs quotes. cmd.exe still expands %,
  // so untrusted text must go through `input`, never `args`.
  const needsShell = /\.cmd$/i.test(path);
  const quote = (text: string) => `"${text.replaceAll('"', '\\"')}"`;
  // Node warns about separate arguments with a shell, because it only joins them.
  const [file, fileArgs] = needsShell
    ? [[path, ...args].map(quote).join(' '), []]
    : [path, args];
  const running = execFileAsync(file, fileArgs, {
    ...options,
    // OpenCode trusts PWD over its real working folder.
    env: {
      ...process.env,
      ...(options.cwd && { PWD: options.cwd }),
      ...options.env,
    },
    encoding: 'utf8',
    windowsHide: true,
    shell: needsShell,
  });
  running.child.stdin?.on('error', () => {});
  running.child.stdin?.end(input);

  // execFile's own timeout stops only the shell, and the tool behind a .cmd shim would keep running.
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    if (needsShell) {
      execFile('taskkill', ['/PID', String(running.child.pid), '/T', '/F']);
    } else {
      running.child.kill();
    }
  }, timeout);

  try {
    return (await running).stdout;
  } catch (error) {
    throw Object.assign(error as Error, { killed: timedOut });
  } finally {
    clearTimeout(timer);
  }
}
