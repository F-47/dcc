import { join } from 'node:path';
import { migrateDatabase } from '../../src/prisma/migrate-database.js';

export function createTestDatabase(directory: string) {
  const databaseUrl = `file:${join(directory, 'test.db')}`;
  migrateDatabase(databaseUrl);

  return databaseUrl;
}
