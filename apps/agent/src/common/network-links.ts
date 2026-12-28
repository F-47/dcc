import { readlink } from 'node:fs/promises';
import { dirname, isAbsolute, parse, relative, resolve, sep } from 'node:path';

const MAX_LINKS = 40;

// Windows signs in to a network share as soon as a link to it is followed, so a link in an untrusted
// project could send the user's credentials to a stranger's server.
export async function leadsToNetwork(
  path: string,
  trustedFolder: string,
  linksLeft = MAX_LINKS,
): Promise<boolean> {
  if (process.platform !== 'win32') return false;

  const inside = relative(trustedFolder, path);
  const isElsewhere = isAbsolute(inside);
  if (isElsewhere && path.startsWith('\\\\')) return true;

  let current = isElsewhere ? parse(path).root : trustedFolder;
  const names = relative(current, path).split(sep);

  for (const [index, name] of names.entries()) {
    current = resolve(current, name);
    const target = await readlink(current).catch(() => null);
    if (target === null) continue;
    if (linksLeft === 0) return true;

    const next = resolve(dirname(current), target, ...names.slice(index + 1));
    return leadsToNetwork(next, trustedFolder, linksLeft - 1);
  }

  return false;
}

// The user's own folders have no project path. Only links inside a project are untrusted.
export async function isNetworkLinkInProject(
  path: string,
  projectPath: string | undefined,
): Promise<boolean> {
  return projectPath !== undefined && leadsToNetwork(path, projectPath);
}
