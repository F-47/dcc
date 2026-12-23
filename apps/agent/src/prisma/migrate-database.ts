import { Logger } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { findPackageJSON } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const logger = new Logger('Database');

// The same table `prisma migrate` uses, so both can run on one database.
const HISTORY_TABLE = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                    TEXT PRIMARY KEY NOT NULL,
    "checksum"              TEXT NOT NULL,
    "finished_at"           DATETIME,
    "migration_name"        TEXT NOT NULL,
    "logs"                  TEXT,
    "rolled_back_at"        DATETIME,
    "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
)`;

export function migrateDatabase(url: string): void {
  const path = resolve(url.replace(/^file:/, ''));
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });

  // Rebuilding a table drops the old one, which would delete the rows that point to it.
  const database = new DatabaseSync(path, {
    enableForeignKeyConstraints: false,
    timeout: 5_000,
  });

  try {
    database.exec(HISTORY_TABLE);

    const applied = readApplied(database);
    const pending = readMigrations().filter(({ name }) => !applied.has(name));
    if (pending.length === 0) return;

    if (applied.size > 0) backUp(database, path, pending[0].name);
    for (const migration of pending) apply(database, migration);

    logger.log(`Applied ${pending.length} database updates.`);
  } finally {
    database.close();
  }
}

type TMigration = { name: string; sql: Buffer };

function readMigrations(): TMigration[] {
  const folder = join(
    dirname(findPackageJSON(import.meta.url)!),
    'prisma',
    'migrations',
  );

  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort()
    .map((name) => ({
      name,
      sql: readFileSync(join(folder, name, 'migration.sql')),
    }));
}

function readApplied(database: DatabaseSync): Set<string> {
  const rows = database
    .prepare(
      'SELECT migration_name AS name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL',
    )
    .all();

  return new Set(rows.map(({ name }) => String(name)));
}

function backUp(database: DatabaseSync, path: string, nextMigration: string) {
  const backup = `${path}.before-${nextMigration}`;

  rmSync(backup, { force: true });
  database.prepare('VACUUM INTO ?').run(backup);
  logger.log(`Backed up the database to ${backup}`);
}

function apply(database: DatabaseSync, { name, sql }: TMigration): void {
  const startedAt = Date.now();
  database.exec('BEGIN IMMEDIATE');

  try {
    database.exec(sql.toString('utf8'));
    database
      .prepare(
        `INSERT INTO _prisma_migrations (id, checksum, migration_name, started_at, finished_at, applied_steps_count)
         VALUES (?, ?, ?, ?, ?, 1)`,
      )
      .run(
        randomUUID(),
        createHash('sha256').update(sql).digest('hex'),
        name,
        startedAt,
        Date.now(),
      );
    database.exec('COMMIT');
  } catch (error) {
    if (database.isTransaction) database.exec('ROLLBACK');
    throw new Error(`Couldn't apply the database update "${name}".`, {
      cause: error,
    });
  }
}
