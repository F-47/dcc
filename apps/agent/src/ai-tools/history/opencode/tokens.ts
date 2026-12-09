import type { DatabaseSync } from 'node:sqlite';
import { readSqlite, tableNames } from '../sqlite.js';
import { firstOpencodeSessionAt, opencodeDatabasePath } from './skill-uses.js';
import {
  NO_TOKENS,
  numberOr0,
  sumBreakdown,
  type TTokenHistory,
} from '../token-records.js';

type TMessageRow = {
  id: string;
  sessionId: string;
  at: number;
  cwd: unknown;
  model: unknown;
  provider: unknown;
  input: unknown;
  output: unknown;
  reasoning: unknown;
  cacheRead: unknown;
  cacheWrite: unknown;
  cost: unknown;
};

const TOKEN_COLUMNS = `
         json_extract(m.data, '$.tokens.input') as input,
         json_extract(m.data, '$.tokens.output') as output,
         json_extract(m.data, '$.tokens.reasoning') as reasoning,
         json_extract(m.data, '$.tokens.cache.read') as cacheRead,
         json_extract(m.data, '$.tokens.cache.write') as cacheWrite,
         json_extract(m.data, '$.cost') as cost`;

const LEGACY_MESSAGES_SQL = `
  select m.id,
         m.session_id as sessionId,
         m.time_created as at,
         s.directory as cwd,
         json_extract(m.data, '$.modelID') as model,
         json_extract(m.data, '$.providerID') as provider,
         ${TOKEN_COLUMNS}
  from message m
  left join session s on s.id = m.session_id
  where json_extract(m.data, '$.role') = 'assistant'`;

// OpenCode 2 copies all history into session_message and writes only there; the message table stops at the upgrade.
const MESSAGES_SQL = `
  select m.id,
         m.session_id as sessionId,
         m.time_created as at,
         s.directory as cwd,
         json_extract(m.data, '$.model.id') as model,
         json_extract(m.data, '$.model.providerID') as provider,
         ${TOKEN_COLUMNS}
  from session_message m
  left join session_v2 s on s.id = m.session_id
  where m.type in ('assistant', 'compaction')`;

export function readOpencodeTokens(): TTokenHistory {
  return readSqlite(opencodeDatabasePath(), NO_TOKENS, (db) => {
    const tables = tableNames(db);
    const rows = queryRows(
      db,
      tables.has('session_message') ? MESSAGES_SQL : LEGACY_MESSAGES_SQL,
    );

    return {
      records: rows.map((row) => {
        const breakdown = {
          input: numberOr0(row.input),
          output: numberOr0(row.output) + numberOr0(row.reasoning),
          cacheRead: numberOr0(row.cacheRead),
          cacheWrite: numberOr0(row.cacheWrite),
        };

        return {
          key: `opencode:${row.id}`,
          at: row.at,
          sessionId: row.sessionId,
          cwd: typeof row.cwd === 'string' ? row.cwd : null,
          model: modelName(row.provider, row.model),
          total: sumBreakdown(breakdown),
          breakdown,
          costUsd: numberOr0(row.cost),
        };
      }),
      firstAt: firstOpencodeSessionAt(db, tables),
    };
  });
}

function queryRows(db: DatabaseSync, sql: string): TMessageRow[] {
  return db.prepare(sql).all() as TMessageRow[];
}

function modelName(provider: unknown, model: unknown): string {
  if (typeof model !== 'string') return 'unknown';
  return typeof provider === 'string' ? `${provider}/${model}` : model;
}
