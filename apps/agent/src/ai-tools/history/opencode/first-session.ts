import type { DatabaseSync } from 'node:sqlite';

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
