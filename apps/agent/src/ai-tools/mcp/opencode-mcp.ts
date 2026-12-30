import type { TMcpScope, TMcpServer, TMcpServers } from '@deveye/shared';
import { join } from 'node:path';
import { configHome } from '../config-files/config-home.js';
import {
  isRecord,
  keysOf,
  parseStrictJsonc,
  readConfigFile,
  recordEntries,
  textOf,
  textsOf,
  unreadablePaths,
  type TRecord,
} from '../config-files/config-file.js';
import { maskedCommand, maskedUrl } from '../config-files/masked-secrets.js';

const CONFIG_NAMES = ['opencode.json', 'opencode.jsonc'];

function configPaths(projectPath?: string): string[] {
  const folders = projectPath
    ? [projectPath, join(projectPath, '.opencode')]
    : [join(configHome(), 'opencode')];

  return folders.flatMap((folder) =>
    CONFIG_NAMES.map((name) => join(folder, name)),
  );
}

function isServer(entry: TRecord): boolean {
  return entry.type === 'local' || entry.type === 'remote';
}

function serverEntries(config: TRecord | null): [string, TRecord][] {
  const mcp = config?.mcp;
  const isNested =
    isRecord(mcp) && isRecord(mcp.servers) && !isServer(mcp.servers);
  const servers = isNested ? mcp.servers : mcp;

  return recordEntries(servers).filter(([, entry]) => isServer(entry));
}

function toServer(
  name: string,
  entry: TRecord,
  scope: TMcpScope,
  configPath: string,
): TMcpServer {
  const isRemote = entry.type === 'remote';

  return {
    name,
    tool: 'opencode',
    scope,
    transport: isRemote ? 'http' : 'stdio',
    target: isRemote
      ? maskedUrl(textOf(entry.url) ?? '')
      : maskedCommand(textsOf(entry.command)),
    envNames: keysOf(entry.environment),
    headerNames: keysOf(entry.headers),
    enabled: entry.disabled !== true && entry.enabled !== false,
    configPath,
  };
}

export async function readOpencodeMcp(
  projectPath?: string,
): Promise<TMcpServers> {
  const scope: TMcpScope = projectPath ? 'project' : 'user';
  const files = await Promise.all(
    configPaths(projectPath).map(async (path) => ({
      path,
      file: await readConfigFile(path, parseStrictJsonc),
    })),
  );

  return {
    servers: files.flatMap(({ path, file }) =>
      serverEntries(file.data).map(([name, entry]) =>
        toServer(name, entry, scope, path),
      ),
    ),
    unreadableFiles: unreadablePaths(files),
  };
}
