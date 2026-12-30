import { sshServerPayloadSchema } from '@deveye/shared';
import { glob, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { errorCodeOf, isMissingPath } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';
import { sshDirectory } from '../git-ssh-keys/keys/ssh-key.directory.js';

export async function findSshConfigHosts(): Promise<string[]> {
  const names = await hostNamesIn(join(sshDirectory(), 'config'), new Set());

  return [...new Set(names)]
    .filter(isConnectableHost)
    .sort((a, b) => a.localeCompare(b));
}

export async function findSshConfigUsername(host: string): Promise<string> {
  const settings = await runTool('ssh', ['-G', '--', host]);

  return /^user (.+)$/m.exec(settings)?.[1].trim() ?? '';
}

async function hostNamesIn(
  configPath: string,
  visited: Set<string>,
): Promise<string[]> {
  if (visited.has(configPath)) return [];
  visited.add(configPath);

  const names: string[] = [];

  for (const line of (await readConfig(configPath)).split(/\r?\n/)) {
    const [, keyword, value] =
      /^\s*(host|include)(?:\s*=\s*|\s+)(.*)$/i.exec(line) ?? [];
    if (!keyword) continue;

    for (const word of wordsOf(value)) {
      if (keyword.toLowerCase() === 'host') {
        names.push(word);
        continue;
      }
      for (const included of await includedPaths(word)) {
        names.push(...(await hostNamesIn(included, visited)));
      }
    }
  }

  return names;
}

async function readConfig(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    // An Include such as conf.d/* can also match a folder, which SSH skips.
    if (isMissingPath(error) || errorCodeOf(error) === 'EISDIR') return '';

    throw error;
  }
}

function wordsOf(value: string): string[] {
  const words = value.match(/"[^"]*"|\S+/g) ?? [];
  const comment = words.findIndex((word) => word.startsWith('#'));

  return words
    .slice(0, comment === -1 ? undefined : comment)
    .map((word) => word.replaceAll('"', ''));
}

async function includedPaths(pattern: string): Promise<string[]> {
  const cwd = sshDirectory();
  const fullPattern = pattern.replace(/^~(?=[\\/])/, () => homedir());
  const paths: string[] = [];

  for await (const match of glob(fullPattern, { cwd })) {
    paths.push(resolve(cwd, match));
  }

  return paths.sort();
}

// Leaves out patterns such as `*.example.com`, which are not one server.
function isConnectableHost(name: string): boolean {
  return sshServerPayloadSchema.shape.host.safeParse(name).success;
}
