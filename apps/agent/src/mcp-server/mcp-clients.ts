import { AI_TOOL_IDS, type TAiToolId } from '@deveye/shared';
import { BadRequestException } from '@nestjs/common';
import { applyEdits, modify } from 'jsonc-parser';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parse as parseToml, stringify } from 'smol-toml';
import {
  isRecord,
  parseStrictJsonc,
  type TRecord,
} from '../ai-tools/config-files/config-file.js';
import { configHome } from '../ai-tools/config-files/config-home.js';
import { codexHome } from '../ai-tools/history/codex/skill-uses.js';
import { pathExists } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';

export type TMcpEndpoint = { url: string; token: string };

type TMcpClient = {
  path: () => string | Promise<string>;
  urlKey: string;
  headersKey: string;
  parse: (text: string) => unknown;
  serversPath: (config: TRecord) => string[];
  type?: string;
  write: (text: string, path: string[], entry: TRecord | null) => string;
};

const SERVER_NAME = 'deveye';

const CLIENTS: Record<TAiToolId, TMcpClient> = {
  'claude-code': {
    path: () => join(homedir(), '.claude.json'),
    urlKey: 'url',
    headersKey: 'headers',
    type: 'http',
    parse: parseStrictJsonc,
    serversPath: () => ['mcpServers'],
    write: writeJsonEntry,
  },
  codex: {
    path: () => join(codexHome(), 'config.toml'),
    urlKey: 'url',
    headersKey: 'http_headers',
    parse: parseToml,
    serversPath: () => ['mcp_servers'],
    write: writeTomlEntry,
  },
  opencode: {
    path: async () => {
      const [json, jsonc] = ['opencode.json', 'opencode.jsonc'].map((name) =>
        join(configHome(), 'opencode', name),
      );
      return (await pathExists(jsonc)) ? jsonc : json;
    },
    urlKey: 'url',
    headersKey: 'headers',
    type: 'remote',
    parse: parseStrictJsonc,
    serversPath: ({ mcp }) =>
      isRecord(mcp) && isRecord(mcp.servers) && !('type' in mcp.servers)
        ? ['mcp', 'servers']
        : ['mcp'],
    write: writeJsonEntry,
  },
  antigravity: {
    path: () => join(homedir(), '.gemini', 'config', 'mcp_config.json'),
    urlKey: 'serverUrl',
    headersKey: 'headers',
    parse: parseStrictJsonc,
    serversPath: () => ['mcpServers'],
    write: writeJsonEntry,
  },
};

export async function connectTool(
  tool: TAiToolId,
  { url, token }: TMcpEndpoint,
): Promise<void> {
  const { type, urlKey, headersKey } = CLIENTS[tool];

  await writeEntry(tool, {
    ...(type && { type }),
    [urlKey]: url,
    [headersKey]: { Authorization: `Bearer ${token}` },
  });
}

export function disconnectTool(tool: TAiToolId): Promise<void> {
  return writeEntry(tool, null);
}

export async function findConnectedTools({
  url,
  token,
}: TMcpEndpoint): Promise<TAiToolId[]> {
  const tools = await Promise.all(
    AI_TOOL_IDS.map(async (tool) => {
      const { urlKey, headersKey } = CLIENTS[tool];
      const entry = await readEntry(tool).catch(() => null);
      const headers = entry?.[headersKey];

      return entry?.[urlKey] === url &&
        isRecord(headers) &&
        headers.Authorization === `Bearer ${token}`
        ? [tool]
        : [];
    }),
  );

  return tools.flat();
}

async function readEntry(tool: TAiToolId): Promise<TRecord | null> {
  const { path, parse, serversPath } = CLIENTS[tool];
  const config = parseConfig((await readText(await path())) ?? '', parse);
  const entry = valueAt(config, [...serversPath(config), SERVER_NAME]);

  return isRecord(entry) ? entry : null;
}

async function writeEntry(
  tool: TAiToolId,
  entry: TRecord | null,
): Promise<void> {
  const { path, parse, serversPath, write } = CLIENTS[tool];
  const file = await path();
  const text = (await readText(file)) ?? '';

  try {
    const config = parseConfig(text, parse);
    const entryPath = [...serversPath(config), SERVER_NAME];
    if (!entry && valueAt(config, entryPath) === undefined) return;

    const edited = write(text, entryPath, entry);
    const isSafe = isDeepStrictEqual(
      plain(parseConfig(edited, parse)),
      plain(withValueAt(config, entryPath, entry)),
    );
    if (!isSafe) throw new Error('The edit changed something else');

    await writeText(file, edited, 0o600);
  } catch (error) {
    throw new BadRequestException(
      `DevEye can't change ${file} safely. Check it for typos, or edit it by hand.`,
      { cause: error },
    );
  }
}

function parseConfig(text: string, parse: TMcpClient['parse']): TRecord {
  const config = text.trim() ? parse(text) : {};
  if (!isRecord(config)) throw new Error('The config is not an object');

  return config;
}

function valueAt(config: TRecord, path: string[]): unknown {
  return path.reduce<unknown>(
    (value, key) => (isRecord(value) ? value[key] : undefined),
    config,
  );
}

function withValueAt(
  config: TRecord,
  [key, ...rest]: string[],
  value: TRecord | null,
): TRecord {
  if (rest.length === 0) {
    return { ...config, [key]: value ?? undefined };
  }

  const child = config[key];
  return {
    ...config,
    [key]: withValueAt(isRecord(child) ? child : {}, rest, value),
  };
}

// An emptied list of servers may disappear in TOML, which has no line of its own for it.
function plain(config: TRecord): unknown {
  return JSON.parse(
    JSON.stringify(config, (_, value: unknown) =>
      isRecord(value) && Object.keys(value).length === 0 ? undefined : value,
    ) ?? '{}',
  );
}

function writeJsonEntry(
  text: string,
  path: string[],
  entry: TRecord | null,
): string {
  const json = text.trim() ? text : '{}\n';

  return applyEdits(
    json,
    modify(json, path, entry ?? undefined, {
      formattingOptions: {
        insertSpaces: true,
        tabSize: 2,
        eol: json.includes('\r\n') ? '\r\n' : '\n',
      },
    }),
  );
}

function writeTomlEntry(
  text: string,
  path: string[],
  entry: TRecord | null,
): string {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const table = path.join('.');
  let isInEntry = false;

  const others = text.split(/\r?\n/).filter((line) => {
    const header = line.trim();
    if (header.startsWith('[')) {
      isInEntry =
        header.startsWith(`[${table}]`) || header.startsWith(`[${table}.`);
    }
    return !isInEntry || header.startsWith('#');
  });
  const rest = others.join(newline).trimEnd();
  if (!entry) return rest && rest + newline;

  const added = stringify({ [path[0]]: { [path[1]]: entry } })
    .trim()
    .replaceAll('\n', newline);
  return `${rest && rest + newline + newline}${added}${newline}`;
}
