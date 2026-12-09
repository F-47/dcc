import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { readSqlite, tableNames } from '../sqlite.js';
import { NO_USAGE, type TFileUsage } from '../history-files.js';

type TSkillRow = { skill: unknown; at: unknown; cwd: unknown };

const SKILL_CALLS_SQL = `
  select json_extract(p.data, '$.state.input.name') as skill,
         p.time_created as at,
         s.directory as cwd
  from part p
  left join session s on s.id = p.session_id
  where json_extract(p.data, '$.tool') = 'skill'`;

// OpenCode 2 copies all history into session_message and stores tool calls inside it; reading part as well would count old calls twice.
const SKILL_CALLS_V2_SQL = `
  select coalesce(json_extract(c.value, '$.state.metadata.name'),
                  json_extract(c.value, '$.state.input.id')) as skill,
         m.time_created as at,
         s.directory as cwd
  from session_message m
  join json_each(m.data, '$.content') c
  left join session_v2 s on s.id = m.session_id
  where m.type = 'assistant'
    and m.data like '%"skill"%'
    and json_extract(c.value, '$.type') = 'tool'
    and json_extract(c.value, '$.name') = 'skill'`;

export function opencodeDatabasePath(): string {
  const dataHome =
    process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');

  return join(dataHome, 'opencode', 'opencode.db');
}

export class OpencodeHistory {
  private cached: { signature: string; usage: TFileUsage } | null = null;

  async read(): Promise<TFileUsage> {
    const path = opencodeDatabasePath();
    const signature = await this.signature(path);

    if (signature === null) return NO_USAGE;
    if (this.cached?.signature === signature) return this.cached.usage;

    const usage = readDatabase(path);
    this.cached = { signature, usage };

    return usage;
  }

  clear(): void {
    this.cached = null;
  }

  // Recent writes sit in the -wal file until SQLite checkpoints them into the main file.
  private async signature(path: string): Promise<string | null> {
    const [db, wal] = await Promise.all([
      stat(path).catch(() => null),
      stat(`${path}-wal`).catch(() => null),
    ]);

    if (!db) return null;

    return [db.mtimeMs, db.size, wal?.mtimeMs ?? 0, wal?.size ?? 0].join(':');
  }
}

function readDatabase(path: string): TFileUsage {
  return readSqlite(path, NO_USAGE, (db) => {
    const tables = tableNames(db);
    const rows = tables.has('session_message')
      ? querySkillRows(db, SKILL_CALLS_V2_SQL)
      : querySkillRows(db, SKILL_CALLS_SQL);

    return {
      events: rows.flatMap((row) =>
        typeof row.skill === 'string' && typeof row.at === 'number'
          ? [
              {
                tool: 'opencode' as const,
                skill: row.skill,
                at: row.at,
                cwd: typeof row.cwd === 'string' ? row.cwd : null,
              },
            ]
          : [],
      ),
      firstAt: firstOpencodeSessionAt(db, tables),
    };
  });
}

function querySkillRows(db: DatabaseSync, sql: string): TSkillRow[] {
  return db.prepare(sql).all() as TSkillRow[];
}

export function firstOpencodeSessionAt(
  db: DatabaseSync,
  tables: Set<string>,
): number | null {
  const starts = ['session', 'session_v2']
    .filter((table) => tables.has(table))
    .map(
      (table) =>
        (
          db.prepare(`select min(time_created) as at from ${table}`).get() as
            { at: unknown } | undefined
        )?.at,
    )
    .filter((at): at is number => typeof at === 'number');

  return starts.length ? Math.min(...starts) : null;
}
