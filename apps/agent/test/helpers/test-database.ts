import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export async function createTestDatabase(directory: string) {
  const databasePath = join(directory, 'test.db');
  const database = new DatabaseSync(databasePath);

  try {
    const migrationsPath = join(import.meta.dirname, '../../prisma/migrations');
    const migrations = await readdir(migrationsPath, { withFileTypes: true });
    for (const migration of migrations
      .filter((entry) => entry.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name))) {
      database.exec(
        await readFile(
          join(migrationsPath, migration.name, 'migration.sql'),
          'utf8',
        ),
      );
    }
  } finally {
    database.close();
  }

  return `file:${databasePath}`;
}
