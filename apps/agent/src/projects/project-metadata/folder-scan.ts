import type { Dirent } from 'node:fs';
import { extname, join } from 'node:path';
import {
  isIgnoredFolder,
  readEntries,
  walkFolders,
  type TWalkedFolder,
} from '../../common/walk-folders.js';
import {
  APP_FILE_EXTENSIONS,
  APP_FILES,
  LANGUAGE_BY_EXTENSION,
  SAMPLE_DIRS,
} from './project-metadata.constants.js';

const MAX_LANGUAGE_SCAN_DEPTH = 12;
const MAX_LANGUAGE_SCAN_FILES = 4000;
const MAX_PACKAGE_DEPTH = 4;
const MAX_APP_DEPTH = 3;
const MAX_PACKAGES = 50;
const MAX_PACKAGE_SCAN_DIRS = 500;

export type TWorkspacePackageDirectory = {
  dir: string;
  relPath: string;
};

export async function countLanguageFiles(
  rootDir: string,
  skipDirPaths = new Set<string>(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const queue = [{ dir: rootDir, rel: '', depth: 0 }];
  let filesCounted = 0;

  while (queue.length > 0 && filesCounted < MAX_LANGUAGE_SCAN_FILES) {
    const { dir, rel, depth } = queue.shift()!;

    for (const entry of await readEntries(dir)) {
      if (filesCounted >= MAX_LANGUAGE_SCAN_FILES) break;

      if (entry.isDirectory()) {
        const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const isSkipped =
          depth >= MAX_LANGUAGE_SCAN_DEPTH ||
          isIgnoredFolder(entry.name) ||
          skipDirPaths.has(childRel);

        if (!isSkipped) {
          queue.push({
            dir: join(dir, entry.name),
            rel: childRel,
            depth: depth + 1,
          });
        }
        continue;
      }

      const language =
        entry.isFile() &&
        LANGUAGE_BY_EXTENSION[extname(entry.name).toLowerCase()];

      if (!language) continue;

      filesCounted++;
      counts.set(language, (counts.get(language) ?? 0) + 1);
    }
  }

  return counts;
}

export async function findWorkspacePackages(
  rootDir: string,
): Promise<TWorkspacePackageDirectory[]> {
  return collectPackages(
    walkFolders(rootDir, {
      maxDepth: MAX_PACKAGE_DEPTH,
      maxFolders: MAX_PACKAGE_SCAN_DIRS,
    }),
    ({ entries }) => hasFile(entries, (name) => name === 'package.json'),
  );
}

// Apps that only share a folder, such as a frontend next to its services, with no workspace file.
export async function findSeparateApps(
  rootDir: string,
  rootFiles: Set<string>,
  listedModules: TWorkspacePackageDirectory[] = [],
): Promise<TWorkspacePackageDirectory[]> {
  const isApp = ({ entries, relativePath }: TWalkedFolder) =>
    relativePath !== '' && hasFile(entries, isAppFile);

  const found = await collectPackages(
    walkFolders(rootDir, {
      maxDepth: MAX_APP_DEPTH,
      maxFolders: MAX_PACKAGE_SCAN_DIRS,
      skip: (name) => isIgnoredFolder(name) || SAMPLE_DIRS.has(name),
      stopAt: isApp,
    }),
    isApp,
  );
  const unseenModules = listedModules.filter(
    ({ relPath }) =>
      !found.some((app) => `${relPath}/`.startsWith(`${app.relPath}/`)),
  );
  const apps = [...found, ...unseenModules].slice(0, MAX_PACKAGES);
  const rootIsApp = [...rootFiles].some(isAppFile);

  // One app inside another is usually a helper, like a functions folder.
  return rootIsApp && apps.length < 2 ? [] : apps;
}

async function collectPackages(
  folders: AsyncGenerator<TWalkedFolder>,
  isPackage: (folder: TWalkedFolder) => boolean,
): Promise<TWorkspacePackageDirectory[]> {
  const packages: TWorkspacePackageDirectory[] = [];

  for await (const folder of folders) {
    if (folder.relativePath === '' || !isPackage(folder)) continue;

    packages.push({ dir: folder.path, relPath: folder.relativePath });
    if (packages.length >= MAX_PACKAGES) break;
  }

  return packages;
}

function isAppFile(name: string) {
  return (
    APP_FILES.includes(name) || APP_FILE_EXTENSIONS.includes(extname(name))
  );
}

function hasFile(entries: Dirent[], matches: (name: string) => boolean) {
  return entries.some((entry) => entry.isFile() && matches(entry.name));
}
