import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  forEachJsonLine,
  listFilesDeep,
  parseJson,
  toTime,
  type TFileUsage,
  type TUsageEvent,
} from './skill-usage.events.js';

const MENTION_PATTERN = /(?:^|\s)\$([a-z0-9][\w:.-]*)/gi;
const SKILL_FILE_PATTERN = /[\\/]+([\w.-]+)[\\/]+SKILL\.md/g;
const MENTION_COVERS_READ_MS = 10 * 60 * 1000;

type TPayload = {
  type?: unknown;
  role?: unknown;
  cwd?: unknown;
  content?: unknown;
};

function codexHome(): string {
  return process.env.CODEX_HOME || join(homedir(), '.codex');
}

export async function listCodexHistoryFiles(): Promise<string[]> {
  const home = codexHome();
  const [sessionFiles, indexedFiles] = await Promise.all([
    listFilesDeep(join(home, 'sessions'), (name) =>
      /^rollout-.*\.jsonl$/.test(name),
    ),
    listIndexedRollouts(home),
  ]);

  return [...new Set([...sessionFiles, ...indexedFiles])];
}

async function listIndexedRollouts(home: string): Promise<string[]> {
  const names = await readdir(home).catch(() => []);
  const stateFiles = names.filter((name) => /^state_\d+\.sqlite$/.test(name));

  return stateFiles.flatMap((name) => {
    let db: DatabaseSync | null = null;

    try {
      db = new DatabaseSync(join(home, name), { readOnly: true });
      const rows = db
        .prepare('select rollout_path as path from threads')
        .all() as { path: unknown }[];

      return rows.flatMap((row) =>
        typeof row.path === 'string' && row.path ? [row.path] : [],
      );
    } catch {
      return [];
    } finally {
      db?.close();
    }
  });
}

// Built from Codex's documented `$skill` mentions; not yet checked against a real session file.
export async function readCodexHistory(path: string): Promise<TFileUsage> {
  const events: TUsageEvent[] = [];
  const lastMention = new Map<string, number>();
  let firstAt: number | null = null;
  let cwd: string | null = null;

  await forEachJsonLine(path, (line) => {
    const entry = parseJson(line);
    if (!entry) return;

    const at = toTime(entry.timestamp);
    if (at === null) return;

    firstAt ??= at;

    const payload = (entry.payload ?? {}) as TPayload;

    if (entry.type === 'session_meta' && typeof payload.cwd === 'string') {
      cwd = payload.cwd;
      return;
    }

    const add = (skill: string) =>
      events.push({ tool: 'codex', skill, at, cwd });

    if (payload.type === 'message' && payload.role === 'user') {
      for (const skill of findMentions(payload.content)) {
        lastMention.set(skill, at);
        add(skill);
      }
      return;
    }

    const isToolCall =
      typeof payload.type === 'string' &&
      payload.type.includes('call') &&
      !payload.type.includes('output');

    if (!isToolCall || !line.includes('SKILL.md')) return;

    for (const match of line.matchAll(SKILL_FILE_PATTERN)) {
      const skill = match[1];
      const mentionedAt = lastMention.get(skill);

      if (
        mentionedAt === undefined ||
        at - mentionedAt > MENTION_COVERS_READ_MS
      ) {
        add(skill);
      }
    }
  });

  return { events, firstAt };
}

function findMentions(content: unknown): string[] {
  if (!Array.isArray(content)) return [];

  return content.flatMap((block: unknown) => {
    const text = (block as { text?: unknown }).text;

    return typeof text === 'string'
      ? [...text.matchAll(MENTION_PATTERN)].map((match) => match[1])
      : [];
  });
}
