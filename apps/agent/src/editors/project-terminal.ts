import { findExecutable } from '../common/run-tool.js';
import type { TEditorLaunch } from './installed-editors.js';

const LINUX_TERMINALS = [
  'x-terminal-emulator',
  'gnome-terminal',
  'konsole',
  'xfce4-terminal',
  'kitty',
  'alacritty',
  'xterm',
];

export async function findTerminal(
  projectPath: string,
): Promise<TEditorLaunch | null> {
  if (process.platform === 'darwin') {
    return { program: 'open', args: ['-a', 'Terminal', projectPath] };
  }

  if (process.platform === 'win32') {
    const program = await findExecutable('wt');

    return program ? { program, args: ['-d', projectPath] } : null;
  }

  for (const name of LINUX_TERMINALS) {
    const program = await findExecutable(name);

    if (program) return { program, args: [] };
  }

  return null;
}
