import { Logger } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const logger = new Logger('AiToolHistory');

export function readSqlite<T>(
  path: string,
  empty: T,
  read: (db: DatabaseSync) => T,
): T {
  if (!existsSync(path)) return empty;

  let db: DatabaseSync | null = null;

  try {
    db = new DatabaseSync(path, { readOnly: true });
    return read(db);
  } catch (error) {
    logger.warn(`Couldn't read ${path}: ${(error as Error).message}`);
    return empty;
  } finally {
    db?.close();
  }
}

export function tableNames(db: DatabaseSync): Set<string> {
  const rows = db
    .prepare("select name from sqlite_master where type = 'table'")
    .all() as { name: string }[];

  return new Set(rows.map((row) => row.name));
}
