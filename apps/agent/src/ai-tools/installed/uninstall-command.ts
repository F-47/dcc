import type { TAiToolId } from '@deveye/shared';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathExists } from '../../common/file-checks.js';
import { isSameFolder } from '../history/session-folder.js';
import { same, type TToolCommand } from './known-ai-tools.js';

const isWindows = process.platform === 'win32';

const NPM_PACKAGES: Partial<Record<TAiToolId, string>> = {
  'claude-code': '@anthropic-ai/claude-code',
  codex: '@openai/codex',
};

type TNativeInstall = { path: string; uninstall: TToolCommand };

const NATIVE_INSTALLS: Partial<Record<TAiToolId, TNativeInstall>> = isWindows
  ? {
      'claude-code': {
        path: join(homedir(), '.local', 'bin', 'claude.exe'),
        // Stops if claude.exe is in use, so a running Claude Code never loses half its files.
        uninstall: powershell(
          'Remove-Item ~\\.local\\bin\\claude.exe, ~\\.local\\share\\claude -Recurse -Force -ErrorAction Stop',
        ),
      },
      antigravity: {
        path: join(
          process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'),
          'agy',
          'bin',
          'agy.exe',
        ),
        uninstall: powershell(
          'Remove-Item $env:LOCALAPPDATA\\agy\\bin\\agy.exe -Force',
        ),
      },
    }
  : {
      'claude-code': {
        path: join(homedir(), '.local', 'bin', 'claude'),
        uninstall: same(
          'rm -f ~/.local/bin/claude && rm -rf ~/.local/share/claude',
        ),
      },
      antigravity: {
        path: join(homedir(), '.local', 'bin', 'agy'),
        uninstall: same('rm ~/.local/bin/agy'),
      },
    };

function powershell(shown: string): TToolCommand {
  return { shown, run: `powershell -NoProfile -Command "${shown}"` };
}

export async function findUninstallCommand(
  id: TAiToolId,
  path: string,
): Promise<TToolCommand | null> {
  if (id === 'opencode') return same('opencode uninstall');

  const npmPackage = NPM_PACKAGES[id];
  const npmModules = isWindows
    ? join(dirname(path), 'node_modules')
    : join(dirname(path), '..', 'lib', 'node_modules');

  if (npmPackage && (await pathExists(join(npmModules, npmPackage)))) {
    return same(`npm uninstall -g ${npmPackage}`);
  }

  const native = NATIVE_INSTALLS[id];
  return native && isSameFolder(native.path, path) ? native.uninstall : null;
}
