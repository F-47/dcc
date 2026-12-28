import type { DatabaseSync } from 'node:sqlite';
import { readSqlite, tableNames } from '../sqlite.js';
import { firstOpencodeSessionAt } from './first-session.js';
import type { TFileUsage } from '../history-files.js';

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

export function readOpencodeSkillUses(path: string): TFileUsage | null {
  return readSqlite<TFileUsage | null>(path, null, (db) => {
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
