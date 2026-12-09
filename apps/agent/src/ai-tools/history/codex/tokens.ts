import { readSqlite } from '../sqlite.js';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { codexHome } from './skill-uses.js';
import {
  NO_TOKENS,
  numberOr0,
  type TTokenHistory,
  type TTokenRecord,
} from '../token-records.js';

type TThreadRow = {
  id: string;
  at: unknown;
  cwd: unknown;
  model: unknown;
  tokens: unknown;
};

const THREADS_SQL = `
  select id,
         coalesce(updated_at_ms, created_at_ms) as at,
         cwd,
         model,
         tokens_used as tokens
  from threads`;

export async function readCodexTokens(): Promise<TTokenHistory> {
  const home = codexHome();
  const names = await readdir(home).catch(() => []);
  const stateFile = names
    .filter((name) => /^state_\d+\.sqlite$/.test(name))
    .sort()
    .at(-1);

  return stateFile ? readThreads(join(home, stateFile)) : NO_TOKENS;
}

function readThreads(path: string): TTokenHistory {
  return readSqlite(path, NO_TOKENS, (db) => {
    const records = (db.prepare(THREADS_SQL).all() as TThreadRow[]).flatMap(
      (row): TTokenRecord[] =>
        typeof row.at === 'number'
          ? [
              {
                key: `codex:${row.id}`,
                at: row.at,
                sessionId: row.id,
                cwd: typeof row.cwd === 'string' ? row.cwd : null,
                model: typeof row.model === 'string' ? row.model : 'unknown',
                total: numberOr0(row.tokens),
                breakdown: null,
                costUsd: null,
              },
            ]
          : [],
    );

    return {
      records,
      firstAt: records.length
        ? Math.min(...records.map((record) => record.at))
        : null,
    };
  });
}
