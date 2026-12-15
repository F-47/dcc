import { Logger } from '@nestjs/common';
import { once } from 'node:events';
import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { Worker } from 'node:worker_threads';
import type { TOpencodeRead } from './database.worker.js';

const logger = new Logger('AiToolHistory');
const WORKER = new URL('./database.worker.js', import.meta.url);

export class OpencodeCache<T> {
  private cached: { signature: string; value: Promise<T | null> } | null = null;

  constructor(
    private readonly kind: TOpencodeRead['kind'],
    private readonly empty: T,
  ) {}

  async read(): Promise<T | null> {
    const path = opencodeDatabasePath();
    const signature = await readSignature(path);

    if (signature === null) return this.empty;

    if (this.cached?.signature !== signature) {
      this.cached = { signature, value: readInWorker<T>(this.kind, path) };
    }

    const value = await this.cached.value;

    // A failed read is tried again next time.
    if (value === null && this.cached?.signature === signature) this.clear();

    return value;
  }

  clear(): void {
    this.cached = null;
  }
}

// SQLite reads block the thread they run on, and this database can take a second to read.
async function readInWorker<T>(
  kind: TOpencodeRead['kind'],
  path: string,
): Promise<T | null> {
  const worker = new Worker(WORKER, { workerData: { kind, path } });

  try {
    const [value] = (await once(worker, 'message')) as [T | null];
    return value;
  } catch (error) {
    logger.warn(`Couldn't read ${path}: ${String(error)}`);
    return null;
  }
}

// Recent writes sit in the -wal file until SQLite checkpoints them into the main file.
async function readSignature(path: string): Promise<string | null> {
  const [db, wal] = await Promise.all([
    stat(path).catch(() => null),
    stat(`${path}-wal`).catch(() => null),
  ]);

  if (!db) return null;

  return [db.mtimeMs, db.size, wal?.mtimeMs ?? 0, wal?.size ?? 0].join(':');
}

function opencodeDatabasePath(): string {
  const dataHome =
    process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');

  return join(dataHome, 'opencode', 'opencode.db');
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
