import type { TMcpScope, TMcpServer, TMcpServers } from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parse as parseToml } from 'smol-toml';
import {
  keysOf,
  readConfigFile,
  recordEntries,
  textOf,
  textsOf,
  unreadablePaths,
  type TRecord,
} from '../config-files/config-file.js';
import { maskedCommand, maskedUrl } from '../config-files/masked-secrets.js';

function headerNames(entry: TRecord): string[] {
  const bearer = textOf(entry.bearer_token_env_var) ? ['Authorization'] : [];

  return [
    ...new Set([
      ...keysOf(entry.http_headers),
      ...keysOf(entry.env_http_headers),
      ...bearer,
    ]),
  ];
}

function toServer(
  name: string,
  entry: TRecord,
  scope: TMcpScope,
  configPath: string,
): TMcpServer {
  const url = textOf(entry.url);

  return {
    name,
    tool: 'codex',
    scope,
    transport: url ? 'http' : 'stdio',
    target: url
      ? maskedUrl(url)
      : maskedCommand([textOf(entry.command) ?? '', ...textsOf(entry.args)]),
    envNames: [...new Set([...keysOf(entry.env), ...textsOf(entry.env_vars)])],
    headerNames: headerNames(entry),
    enabled: entry.enabled !== false,
    configPath,
  };
}

export async function readCodexMcp(projectPath?: string): Promise<TMcpServers> {
  const scope: TMcpScope = projectPath ? 'project' : 'user';
  const configPath = join(projectPath ?? homedir(), '.codex', 'config.toml');
  const file = await readConfigFile(configPath, parseToml);

  return {
    servers: recordEntries(file.data?.mcp_servers).map(([name, entry]) =>
      toServer(name, entry, scope, configPath),
    ),
    unreadableFiles: unreadablePaths([{ path: configPath, file }]),
  };
}
