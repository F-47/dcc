import {
  AI_TOOL_IDS,
  type TAiToolId,
  type TSkill,
  type TSkillScope,
} from '@deveye/shared';
import { createHash } from 'node:crypto';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { isNetworkLinkInProject } from '../../common/network-links.js';
import { splitFrontMatter, textOrNull } from '../config-files/front-matter.js';
import { isWorkflowFile } from '../workflows/workflow-file.js';
import type { TSkillFolder } from './skill-folders.js';

const SKILL_FILE = 'SKILL.md';
const SYNCED_FOLDER = 'synced';
export const SKILL_FILE_MAX_BYTES = 512 * 1024;

export function skillFilePath(skill: Pick<TSkill, 'path'>): string {
  return join(skill.path, SKILL_FILE);
}

export async function scanSkills(
  folders: TSkillFolder[],
  scope: TSkillScope,
): Promise<TSkill[]> {
  const byRealPath = new Map<string, TSkill>();

  for (const folder of folders) {
    for (const entry of await listSkillEntries(folder)) {
      const existing = byRealPath.get(entry.realPath);

      if (existing) {
        existing.locations.push(entry.location);
        existing.tools = mergeTools(existing.tools, folder.tools);
        continue;
      }

      const skill = await readSkill(entry, folder, scope);
      if (skill) byRealPath.set(entry.realPath, skill);
    }
  }

  return [...byRealPath.values()].sort((a, b) => a.name.localeCompare(b.name));
}

type TSkillEntry = {
  location: string;
  realPath: string;
  synced: boolean;
};

async function listSkillEntries(folder: TSkillFolder): Promise<TSkillEntry[]> {
  if (await isNetworkLinkInProject(folder.path, folder.projectPath)) return [];

  const names = await listFolder(folder.path);
  const entries: TSkillEntry[] = [];

  for (const name of names) {
    if (name.startsWith('.')) continue;

    const location = join(folder.path, name);

    if (folder.hasSyncedSkills && name === SYNCED_FOLDER) {
      entries.push(...(await listSyncedEntries(location)));
      continue;
    }

    if (await isNetworkLinkInProject(location, folder.projectPath)) continue;

    const realPath = await realpath(location).catch(() => null);
    if (realPath) entries.push({ location, realPath, synced: false });
  }

  return entries;
}

async function listSyncedEntries(syncedPath: string): Promise<TSkillEntry[]> {
  const entries: TSkillEntry[] = [];

  for (const bucket of await listFolder(syncedPath)) {
    if (bucket.startsWith('.')) continue;

    for (const name of await listFolder(join(syncedPath, bucket))) {
      const location = join(syncedPath, bucket, name);
      const realPath = await realpath(location).catch(() => null);

      if (realPath) entries.push({ location, realPath, synced: true });
    }
  }

  return entries;
}

async function readSkill(
  entry: TSkillEntry,
  folder: TSkillFolder,
  scope: TSkillScope,
): Promise<TSkill | null> {
  const file = join(entry.realPath, SKILL_FILE);
  if (await isNetworkLinkInProject(file, folder.projectPath)) return null;

  const info = await stat(file).catch(() => null);

  if (!info?.isFile()) return null;

  const content =
    info.size <= SKILL_FILE_MAX_BYTES ? await readFile(file, 'utf8') : '';
  const frontMatter = splitFrontMatter(content).data;
  if (isWorkflowFile(content)) return null;
  const folderName = entry.realPath.split(/[\\/]/).at(-1) ?? '';

  return {
    id: createHash('sha1').update(entry.realPath).digest('hex').slice(0, 12),
    name: textOrNull(frontMatter.name) ?? folderName,
    description: textOrNull(frontMatter.description),
    scope,
    path: entry.realPath,
    locations: [entry.location],
    tools: entry.synced ? ['claude-code'] : [...folder.tools],
    synced: entry.synced,
  };
}

function mergeTools(a: TAiToolId[], b: TAiToolId[]): TAiToolId[] {
  return AI_TOOL_IDS.filter((id) => a.includes(id) || b.includes(id));
}

async function listFolder(path: string): Promise<string[]> {
  return readdir(path).catch(() => []);
}
