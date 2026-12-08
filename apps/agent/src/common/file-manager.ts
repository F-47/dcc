import { spawn } from 'node:child_process';

function fileManagerCommand(): string {
  if (process.platform === 'win32') return 'explorer.exe';
  if (process.platform === 'darwin') return 'open';
  return 'xdg-open';
}

export function openInFileManager(folder: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(fileManagerCommand(), [folder], {
      detached: true,
      stdio: 'ignore',
    });

    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
