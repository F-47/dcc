import type { TShellId } from '@deveye/shared';
import { findCommand } from '../ai-tools/installed/installed-ai-tools.js';

const isWindows = process.platform === 'win32';

export const COMMAND_SHELL: TShellId = isWindows ? 'cmd' : 'bash';

// Bash can also exist on Windows, where it may belong to WSL and see another file system.
const SHELLS: TShellId[] = isWindows
  ? ['powershell', 'cmd']
  : ['bash', 'zsh', 'fish'];

export async function findShells(): Promise<TShellId[]> {
  const paths = await Promise.all(SHELLS.map(findCommand));

  return SHELLS.filter((_, index) => paths[index]);
}
