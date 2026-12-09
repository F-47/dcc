import type {
  TSkillScope,
  TSubagent,
  TSubagentDetail,
  TSubagentFile,
} from '@dcc/shared';
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import type { TAgentFolder } from './agent-folders.js';
import { readAgentContent, type TAgentContent } from './agent-file.js';

const AGENT_FILE_MAX_BYTES = 512 * 1024;
const NESTED_AGENT_FILE = 'agent.md';

type TFoundAgent = Omit<TSubagentFile, 'model'> & {
  fileName: string;
  content: TAgentContent;
};

export async function scanAgents(
  folders: TAgentFolder[],
  scope: TSkillScope,
): Promise<TSubagent[]> {
  const found = (await Promise.all(folders.map(listFolderAgents))).flat();
  const byName = new Map<string, TSubagent>();

  for (const agent of found) {
    const name = agent.content.name ?? agent.fileName;
    const key = name.toLowerCase();
    const file = {
      tool: agent.tool,
      path: agent.path,
      model: agent.content.model,
    };
    const existing = byName.get(key);

    if (existing) {
      existing.files.push(file);
      if (!existing.tools.includes(file.tool)) existing.tools.push(file.tool);
      existing.description ??= agent.content.description;
      continue;
    }

    byName.set(key, {
      id: agentId(scope, key),
      name,
      description: agent.content.description,
      scope,
      builtIn: false,
      tools: [file.tool],
      files: [file],
    });
  }

  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function readAgentDetail(
  agent: TSubagent,
): Promise<TSubagentDetail> {
  const [first] = agent.files;
  const content = first ? await readAgentPath(first.path) : null;

  return { ...agent, instructions: content?.instructions ?? '' };
}

function agentId(scope: TSkillScope, key: string): string {
  return createHash('sha1')
    .update(`${scope}:${key}`)
    .digest('hex')
    .slice(0, 12);
}

async function listFolderAgents(folder: TAgentFolder): Promise<TFoundAgent[]> {
  const entries = await readdir(folder.path, { withFileTypes: true }).catch(
    () => [],
  );
  const paths = entries.flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    if (entry.isFile() && entry.name.endsWith(folder.extension)) {
      return [join(folder.path, entry.name)];
    }
    return entry.isDirectory() && folder.tool === 'antigravity'
      ? [join(folder.path, entry.name, NESTED_AGENT_FILE)]
      : [];
  });

  const agents = await Promise.all(
    paths.map(async (path) => {
      const content = await readAgentPath(path);
      return (
        content && {
          tool: folder.tool,
          path,
          fileName: agentFileName(path),
          content,
        }
      );
    }),
  );

  return agents.filter((agent) => agent !== null);
}

function agentFileName(path: string): string {
  const file = basename(path);
  return file === NESTED_AGENT_FILE
    ? basename(join(path, '..'))
    : basename(file, extname(file));
}

async function readAgentPath(path: string): Promise<TAgentContent | null> {
  const info = await stat(path).catch(() => null);
  if (!info?.isFile() || info.size > AGENT_FILE_MAX_BYTES) return null;

  const text = await readFile(path, 'utf8');
  return readAgentContent(text, extname(path) === '.toml' ? '.toml' : '.md');
}
