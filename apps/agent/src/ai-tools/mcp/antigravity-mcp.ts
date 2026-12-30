import type { TMcpScope, TMcpServers } from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  keysOf,
  readConfigFile,
  recordEntries,
  textOf,
  textsOf,
  unreadablePaths,
} from '../config-files/config-file.js';
import { maskedCommand, maskedUrl } from '../config-files/masked-secrets.js';

export async function readAntigravityMcp(
  projectPath?: string,
): Promise<TMcpServers> {
  const scope: TMcpScope = projectPath ? 'project' : 'user';
  const configPath = projectPath
    ? join(projectPath, '.agents', 'mcp_config.json')
    : join(homedir(), '.gemini', 'config', 'mcp_config.json');
  const file = await readConfigFile(configPath, JSON.parse);

  return {
    servers: recordEntries(file.data?.mcpServers).map(([name, entry]) => {
      const url = textOf(entry.serverUrl) ?? textOf(entry.url);

      return {
        name,
        tool: 'antigravity',
        scope,
        transport: url ? 'http' : 'stdio',
        target: url
          ? maskedUrl(url)
          : maskedCommand([
              textOf(entry.command) ?? '',
              ...textsOf(entry.args),
            ]),
        envNames: keysOf(entry.env),
        headerNames: keysOf(entry.headers),
        enabled: entry.disabled !== true,
        configPath,
      };
    }),
    unreadableFiles: unreadablePaths([{ path: configPath, file }]),
  };
}
