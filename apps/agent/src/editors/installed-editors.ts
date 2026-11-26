import { access, readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, delimiter, isAbsolute, join } from 'node:path';
import { findExecutable } from '../common/run-tool.js';
import { KNOWN_EDITORS, type TKnownEditor } from './known-editors.js';

export type TEditorLaunch = {
  program: string;
  args: string[];
  fileOnly?: boolean;
};

export type TInstalledEditor = TKnownEditor & { launch: TEditorLaunch };

type TFindLaunch = (editor: TKnownEditor) => Promise<TEditorLaunch | null>;

const SHIM_DEPTHS = [1, 2, 3];

export async function findInstalledEditors(): Promise<TInstalledEditor[]> {
  const findLaunch = await createLaunchFinder();
  const found = await Promise.all(
    KNOWN_EDITORS.map(async (editor) => {
      const launch = await findLaunch(editor);

      return launch ? [{ ...editor, launch }] : [];
    }),
  );

  return found.flat();
}

async function createLaunchFinder(): Promise<TFindLaunch> {
  if (process.platform === 'darwin') return findOnMac;
  if (process.platform !== 'win32') return findOnLinux;

  const installFolders = await listWindowsInstallFolders();

  return (editor) => findOnWindows(editor, installFolders);
}

async function findOnWindows(
  editor: TKnownEditor,
  installFolders: string[],
): Promise<TEditorLaunch | null> {
  const program =
    (await findInInstallFolders(editor, installFolders)) ??
    (await findNextToCommand(editor)) ??
    (await findInToolboxScript(editor));

  return program ? { program, args: [] } : null;
}

async function listWindowsInstallFolders(): Promise<string[]> {
  const { LOCALAPPDATA, ProgramFiles } = process.env;
  const roots = [
    LOCALAPPDATA && join(LOCALAPPDATA, 'Programs'),
    ProgramFiles,
    ProgramFiles && join(ProgramFiles, 'JetBrains'),
  ].filter((root): root is string => Boolean(root));
  const folders = await Promise.all(
    roots.map(async (root) =>
      (await readFolder(root)).map((name) => join(root, name)),
    ),
  );

  return folders.flat();
}

function findInInstallFolders(editor: TKnownEditor, installFolders: string[]) {
  const candidates = installFolders
    .filter((folder) => isInstallFolderOf(editor, basename(folder)))
    .flatMap((folder) => [
      join(folder, editor.windowsExe),
      join(folder, 'bin', editor.windowsExe),
    ]);

  return findFirstFile(candidates);
}

function isInstallFolderOf({ windowsFolders }: TKnownEditor, name: string) {
  const folder = name.toLowerCase();

  return windowsFolders.some((known) => {
    const prefix = known.toLowerCase();

    return folder === prefix || folder.startsWith(`${prefix} `);
  });
}

async function findNextToCommand(editor: TKnownEditor) {
  for (const folder of findPathFolders()) {
    if (!(await exists(join(folder, `${editor.command}.cmd`)))) continue;

    const program = await findFirstFile(
      SHIM_DEPTHS.map((depth) =>
        join(folder, ...Array<string>(depth).fill('..'), editor.windowsExe),
      ),
    );

    if (program) return program;
  }

  return null;
}

async function findInToolboxScript(editor: TKnownEditor) {
  const { LOCALAPPDATA } = process.env;

  if (!LOCALAPPDATA) return null;

  const script = await readFile(
    join(
      LOCALAPPDATA,
      'JetBrains',
      'Toolbox',
      'scripts',
      `${editor.command}.cmd`,
    ),
    'utf8',
  ).catch(nullWhenMissing);
  const program = script && /"([^"]+\.exe)"/i.exec(script)?.[1];

  return program && (await exists(program)) ? program : null;
}

async function findOnMac(editor: TKnownEditor): Promise<TEditorLaunch | null> {
  const app = await findFirstFile(
    ['/Applications', join(homedir(), 'Applications')].map((folder) =>
      join(folder, `${editor.macApp}.app`),
    ),
  );

  return app
    ? { program: 'open', args: ['-a', app], fileOnly: true }
    : findOnLinux(editor);
}

async function findOnLinux(
  editor: TKnownEditor,
): Promise<TEditorLaunch | null> {
  const program =
    (await findExecutable(editor.command)) ??
    (await findFirstFile([
      join(homedir(), '.local/share/JetBrains/Toolbox/scripts', editor.command),
    ]));

  return program ? { program, args: [] } : null;
}

function findPathFolders() {
  return (process.env.PATH ?? '').split(delimiter).filter(isAbsolute);
}

async function findFirstFile(paths: string[]) {
  for (const path of paths) {
    if (await exists(path)) return path;
  }

  return null;
}

function exists(path: string) {
  return access(path).then(
    () => true,
    () => false,
  );
}

async function readFolder(path: string) {
  return (await readdir(path).catch(nullWhenMissing)) ?? [];
}

function nullWhenMissing(error: unknown): null {
  const { code } = error as NodeJS.ErrnoException;

  if (code === 'ENOENT' || code === 'ENOTDIR') return null;

  throw error;
}
