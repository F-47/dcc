import type {
  TAiToolId,
  TSkillScope,
  TSubagent,
  TSubagentDetail,
  TSubagentFile,
} from '@deveye/shared';
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { isNetworkLinkInProject } from '../../common/network-links.js';
import type { TSubagentFolder } from './subagent-folders.js';
import { readSubagentContent, type TSubagentContent } from './subagent-file.js';

const AGENT_FILE_MAX_BYTES = 512 * 1024;
const NESTED_AGENT_FILE = 'agent.md';

type TFoundSubagent = Omit<TSubagentFile, 'model' | 'effort'> & {
  fileName: string;
  content: TSubagentContent;
};

export async function scanSubagents(
  folders: TSubagentFolder[],
  scope: TSkillScope,
): Promise<TSubagent[]> {
  const found = (await Promise.all(folders.map(listFolderSubagents))).flat();
  const byName = new Map<string, TSubagent>();

  for (const agent of found) {
    const name = agent.content.name ?? agent.fileName;
    const key = name.toLowerCase();
    const file = {
      tool: agent.tool,
      path: agent.path,
      model: agent.content.model,
      effort: agent.content.effort,
    };
    const existing = byName.get(key);

    if (existing) {
      existing.files.push(file);
      if (!existing.tools.includes(file.tool)) existing.tools.push(file.tool);
      existing.description ??= agent.content.description;
      continue;
    }

    byName.set(key, {
      id: subagentId(scope, key),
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

export async function readSubagentDetail(
  agent: TSubagent,
): Promise<TSubagentDetail> {
  const [first] = agent.files;
  const content = first ? await readSubagentPath(first.path, first.tool) : null;

  return { ...agent, instructions: content?.instructions ?? '' };
}

function subagentId(scope: TSkillScope, key: string): string {
  return createHash('sha1')
    .update(`${scope}:${key}`)
    .digest('hex')
    .slice(0, 12);
}

async function listFolderSubagents(
  folder: TSubagentFolder,
): Promise<TFoundSubagent[]> {
  if (await isNetworkLinkInProject(folder.path, folder.projectPath)) return [];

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
      if (await isNetworkLinkInProject(path, folder.projectPath)) return null;

      const content = await readSubagentPath(path, folder.tool);
      return (
        content && {
          tool: folder.tool,
          path,
          fileName: subagentFileName(path),
          content,
        }
      );
    }),
  );

  return agents.filter((agent) => agent !== null);
}

function subagentFileName(path: string): string {
  const file = basename(path);
  return file === NESTED_AGENT_FILE
    ? basename(join(path, '..'))
    : basename(file, extname(file));
}

async function readSubagentPath(
  path: string,
  tool: TAiToolId,
): Promise<TSubagentContent | null> {
  const info = await stat(path).catch(() => null);
  if (!info?.isFile() || info.size > AGENT_FILE_MAX_BYTES) return null;

  return readSubagentContent(await readFile(path, 'utf8'), tool);
}
