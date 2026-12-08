import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { TFileUsage } from './skill-usage.events.js';

type TSkillRow = { skill: unknown; at: unknown; cwd: unknown };

const SKILL_CALLS_SQL = `
  select json_extract(p.data, '$.state.input.name') as skill,
         p.time_created as at,
         s.directory as cwd
  from part p
  left join session s on s.id = p.session_id
  where json_extract(p.data, '$.tool') = 'skill'`;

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

    if (signature === null) return { events: [], firstAt: null };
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
  let db: DatabaseSync | null = null;

  try {
    db = new DatabaseSync(path, { readOnly: true });

    const rows = db.prepare(SKILL_CALLS_SQL).all() as TSkillRow[];
    const first = db
      .prepare('select min(time_created) as at from session')
      .get() as { at: unknown } | undefined;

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
      firstAt: typeof first?.at === 'number' ? first.at : null,
    };
  } catch {
    return { events: [], firstAt: null };
  } finally {
    db?.close();
  }
}
