import { spawn } from 'node:child_process';
import type { TEditorLaunch, TInstalledEditor } from './installed-editors.js';

export function launchEditor(
  { program, args }: TEditorLaunch,
  projectPath: string,
): Promise<void> {
  return launchDetached({ program, args: [...args, projectPath] }, projectPath);
}

export function launchEditorAtFile(
  editor: TInstalledEditor,
  projectPath: string,
  file: string,
  line: number | null,
): Promise<void> {
  const { program, args } = editor.launch;

  return launchDetached(
    {
      program,
      args: [...args, ...toFileArgs(editor, projectPath, file, line)],
    },
    projectPath,
  );
}

function toFileArgs(
  { lineSyntax, launch }: TInstalledEditor,
  projectPath: string,
  file: string,
  line: number | null,
): string[] {
  if (launch.fileOnly) return [file];

  const target = line ? `${file}:${line}` : file;

  switch (lineSyntax) {
    case 'goto':
      return [projectPath, '-g', target];
    case 'suffix':
      return [projectPath, target];
    case 'flag':
      return line ? ['--line', String(line), file] : [file];
  }
}

// No shell, so a project path can't run commands.
export function launchDetached(
  { program, args }: TEditorLaunch,
  cwd: string,
): Promise<void> {
  const env = { ...process.env };

  // Set by tools built on Electron, it would start the editor as plain Node.
  delete env.ELECTRON_RUN_AS_NODE;

  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      cwd,
      detached: true,
      stdio: 'ignore',
      env,
    });

    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
