import type { TMemoryEntry, TProjectMemory } from '@deveye/shared';
import { NotFoundException } from '@nestjs/common';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { nullIfMissing } from '../../common/file-checks.js';
import { splitFrontMatter, textOrNull } from '../config-files/front-matter.js';

const INDEX_FILE = 'MEMORY.md';
const INDEX_LINK = /\]\(([^)\s]+\.md)\)/g;

export function projectMemoryFolder(projectPath: string): string {
  return join(
    homedir(),
    '.claude',
    'projects',
    projectPath.replace(/[^A-Za-z0-9]/g, '-'),
    'memory',
  );
}

function readIfExists(path: string): Promise<string | null> {
  return readFile(path, 'utf8').catch(nullIfMissing);
}

function linkedFiles(index: string): string[] {
  return [...index.matchAll(INDEX_LINK)].map((match) => basename(match[1]));
}

function metadataType(data: Record<string, unknown>): string | null {
  const metadata = data.metadata;
  const nested =
    metadata && typeof metadata === 'object'
      ? (metadata as Record<string, unknown>).type
      : undefined;
  return textOrNull(nested) ?? textOrNull(data.type);
}

function toEntry(
  fileName: string,
  content: string,
  linked: Set<string>,
): TMemoryEntry {
  const { data, body } = splitFrontMatter(content);
  return {
    fileName,
    name: textOrNull(data.name) ?? fileName.replace(/\.md$/, ''),
    description: textOrNull(data.description),
    type: metadataType(data),
    body: body.trim(),
    content,
    inIndex: linked.has(fileName),
  };
}

export async function readProjectMemory(
  projectPath: string,
): Promise<TProjectMemory> {
  const folder = projectMemoryFolder(projectPath);
  const names = await readdir(folder).catch(nullIfMissing);
  if (names === null) return { folder, entries: [], index: null };

  const index = await readIfExists(join(folder, INDEX_FILE));
  const linked = new Set(index ? linkedFiles(index) : []);
  const memoryFiles = names.filter(
    (name) => name.endsWith('.md') && name !== INDEX_FILE,
  );
  const entries = await Promise.all(
    memoryFiles.map(async (name) =>
      toEntry(name, await readFile(join(folder, name), 'utf8'), linked),
    ),
  );

  return {
    folder,
    entries: entries.sort((a, b) => a.name.localeCompare(b.name)),
    index:
      index === null
        ? null
        : {
            lines: index.split(/\r?\n/).filter((line) => line.trim()).length,
            bytes: Buffer.byteLength(index),
            missingFiles: [...linked].filter(
              (name) => !memoryFiles.includes(name),
            ),
          },
  };
}

async function existingMemoryFile(
  projectPath: string,
  fileName: string,
): Promise<string> {
  const path = join(projectMemoryFolder(projectPath), fileName);
  if ((await readIfExists(path)) === null) {
    throw new NotFoundException('Memory not found');
  }
  return path;
}

export async function updateMemory(
  projectPath: string,
  fileName: string,
  content: string,
): Promise<void> {
  await writeFile(await existingMemoryFile(projectPath, fileName), content);
}

export async function trashMemory(
  projectPath: string,
  fileName: string,
): Promise<void> {
  const path = await existingMemoryFile(projectPath, fileName);
  const folder = projectMemoryFolder(projectPath);
  const trash = join(folder, '..', '.deveye-trash', 'memory');

  await mkdir(trash, { recursive: true });
  await rename(path, join(trash, `${Date.now()}-${fileName}`));
  await removeFromIndex(join(folder, INDEX_FILE), fileName);
}

async function removeFromIndex(
  indexPath: string,
  fileName: string,
): Promise<void> {
  const index = await readIfExists(indexPath);
  if (index === null) return;

  const kept = index
    .split(/(?<=\n)/)
    .filter((line) => !linkedFiles(line).includes(fileName));
  await writeFile(indexPath, kept.join(''));
}
