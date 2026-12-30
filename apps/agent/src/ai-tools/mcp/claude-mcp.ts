import type {
  TMcpScope,
  TMcpServer,
  TMcpServers,
  TMcpTransport,
} from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { claudeProjectEntry } from '../config-files/claude-json.js';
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

const TRANSPORTS: Record<string, TMcpTransport> = {
  stdio: 'stdio',
  http: 'http',
  'streamable-http': 'http',
  sse: 'sse',
  ws: 'ws',
};

type TServerList = {
  entries: unknown;
  scope: TMcpScope;
  configPath: string;
  disabled: string[];
};

function toServers({
  entries,
  scope,
  configPath,
  disabled,
}: TServerList): TMcpServer[] {
  return recordEntries(entries).map(([name, entry]) => {
    const transport = TRANSPORTS[textOf(entry.type) ?? 'stdio'] ?? 'stdio';

    return {
      name,
      tool: 'claude-code',
      scope,
      transport,
      target:
        transport === 'stdio'
          ? maskedCommand([textOf(entry.command) ?? '', ...textsOf(entry.args)])
          : maskedUrl(textOf(entry.url) ?? ''),
      envNames: keysOf(entry.env),
      headerNames: keysOf(entry.headers),
      enabled: !disabled.includes(name),
      configPath,
    };
  });
}

// Claude Code downloads claude.ai connectors at startup; locally it only keeps the names of those it ever connected.
function accountConnectors(
  claudeJson: TRecord | null,
  configPath: string,
): TMcpServer[] {
  return textsOf(claudeJson?.claudeAiMcpEverConnected).map((name) => ({
    name,
    tool: 'claude-code',
    scope: 'account',
    transport: 'http',
    target: '',
    envNames: [],
    headerNames: [],
    enabled: true,
    configPath,
  }));
}

export async function readClaudeMcp(
  projectPath?: string,
): Promise<TMcpServers> {
  const claudeJsonPath = join(homedir(), '.claude.json');
  const claudeJson = await readConfigFile(claudeJsonPath, JSON.parse);

  if (!projectPath) {
    return {
      servers: [
        ...toServers({
          entries: claudeJson.data?.mcpServers,
          scope: 'user',
          configPath: claudeJsonPath,
          disabled: [],
        }),
        ...accountConnectors(claudeJson.data, claudeJsonPath),
      ],
      unreadableFiles: unreadablePaths([
        { path: claudeJsonPath, file: claudeJson },
      ]),
    };
  }

  const mcpJsonPath = join(projectPath, '.mcp.json');
  const mcpJson = await readConfigFile(mcpJsonPath, JSON.parse);
  const project = claudeProjectEntry(claudeJson.data, projectPath);
  const toggledOff = textsOf(project.disabledMcpServers);

  return {
    servers: [
      ...toServers({
        entries: mcpJson.data?.mcpServers,
        scope: 'project',
        configPath: mcpJsonPath,
        disabled: [...toggledOff, ...textsOf(project.disabledMcpjsonServers)],
      }),
      ...toServers({
        entries: project.mcpServers,
        scope: 'local',
        configPath: claudeJsonPath,
        disabled: toggledOff,
      }),
    ],
    unreadableFiles: unreadablePaths([
      { path: claudeJsonPath, file: claudeJson },
      { path: mcpJsonPath, file: mcpJson },
    ]),
  };
}
