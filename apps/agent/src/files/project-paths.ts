import type { TFileEntry, TFilePaths } from '@deveye/shared';
import { lstat, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { leadsToNetwork } from '../common/network-links.js';
import type { GitCommands } from '../git/git.commands.js';

const MAX_PATHS = 50_000;
const SKIPPED_FOLDERS = new Set(['node_modules', '.git', 'dist', 'build']);

export async function listGitPaths(
  git: GitCommands,
  root: string,
): Promise<TFilePaths> {
  const [listed, deleted] = await Promise.all([
    git.run(
      ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
      root,
    ),
    git.run(['ls-files', '-z', '--deleted'], root),
  ]);

  const deletedPaths = new Set(splitNul(deleted));
  const paths = [...new Set(splitNul(listed))].filter(
    (path) => !deletedPaths.has(path),
  );

  return capPaths(paths.sort());
}

export async function listFolderPaths(root: string): Promise<TFilePaths> {
  const paths: string[] = [];
  const pending = [''];

  while (pending.length > 0 && paths.length <= MAX_PATHS) {
    const folder = pending.shift()!;

    for (const entry of await readFolder(root, folder)) {
      if (entry.type === 'directory') pending.push(entry.path);
      else paths.push(entry.path);
    }
  }

  return capPaths(paths.sort());
}

export async function readFolder(
  root: string,
  folder: string,
): Promise<TFileEntry[]> {
  const entries = await readdir(join(root, folder), { withFileTypes: true });

  return sortEntries(
    entries
      .filter(
        (entry) => !entry.isDirectory() || !SKIPPED_FOLDERS.has(entry.name),
      )
      .map((entry) => ({
        name: entry.name,
        path: folder ? `${folder}/${entry.name}` : entry.name,
        type: entry.isDirectory() ? 'directory' : 'file',
      })),
  );
}

// Git lists a link to a folder, or a submodule, as if it were a file.
export async function withLinkedFolders(
  root: string,
  entries: TFileEntry[],
): Promise<TFileEntry[]> {
  const checked = await Promise.all(
    entries.map(async (entry) =>
      entry.type === 'file' && (await isFolder(root, entry.path))
        ? { ...entry, type: 'directory' as const }
        : entry,
    ),
  );

  return sortEntries(checked);
}

async function isFolder(root: string, path: string): Promise<boolean> {
  const absolute = join(root, path);

  try {
    const entry = await lstat(absolute);
    if (!entry.isSymbolicLink()) return entry.isDirectory();
    if (await leadsToNetwork(absolute, root)) return false;

    return (await stat(absolute)).isDirectory();
  } catch {
    return false;
  }
}

export function entriesUnder(paths: string[], folder: string): TFileEntry[] {
  const prefix = folder ? `${folder}/` : '';
  const entries = new Map<string, TFileEntry>();

  for (const path of paths) {
    if (!path.startsWith(prefix)) continue;

    const rest = path.slice(prefix.length);
    const slash = rest.indexOf('/');
    const name = slash === -1 ? rest : rest.slice(0, slash);

    if (!entries.has(name)) {
      entries.set(name, {
        name,
        path: prefix + name,
        type: slash === -1 ? 'file' : 'directory',
      });
    }
  }

  return sortEntries([...entries.values()]);
}

function sortEntries(entries: TFileEntry[]): TFileEntry[] {
  return entries.sort(
    (a, b) =>
      Number(b.type === 'directory') - Number(a.type === 'directory') ||
      a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
}

function capPaths(paths: string[]): TFilePaths {
  return {
    paths: paths.slice(0, MAX_PATHS),
    truncated: paths.length > MAX_PATHS,
  };
}

function splitNul(output: string): string[] {
  return output.split('\0').filter(Boolean);
}
