import type { TAiToolId } from '@dcc/shared';
import { createReadStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

export type TUsageEvent = {
  tool: TAiToolId;
  skill: string;
  at: number;
  cwd: string | null;
  callId?: string;
};

export type TFileUsage = {
  events: TUsageEvent[];
  firstAt: number | null;
};

export const NO_USAGE: TFileUsage = { events: [], firstAt: null };

type TCached<T> = { mtimeMs: number; size: number; usage: T };

export class FileUsageCache<T = TFileUsage> {
  private readonly files = new Map<string, TCached<T>>();

  constructor(private readonly empty: T) {}

  async read(path: string, parse: (path: string) => Promise<T>): Promise<T> {
    const info = await stat(path).catch(() => null);

    if (!info) {
      this.files.delete(path);
      return this.empty;
    }

    const cached = this.files.get(path);

    if (cached?.mtimeMs === info.mtimeMs && cached.size === info.size) {
      return cached.usage;
    }

    const usage = await parse(path);
    this.files.set(path, { mtimeMs: info.mtimeMs, size: info.size, usage });

    return usage;
  }

  forgetMissing(present: Set<string>): void {
    for (const path of this.files.keys()) {
      if (!present.has(path)) this.files.delete(path);
    }
  }

  clear(): void {
    this.files.clear();
  }
}

export async function forEachJsonLine(
  path: string,
  onLine: (line: string) => void,
): Promise<void> {
  const lines = createInterface({
    input: createReadStream(path, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  for await (const line of lines) onLine(line);
}

export function parseJson(line: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(line);
    return value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function toTime(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  const time = new Date(value).getTime();

  return Number.isNaN(time) ? null : time;
}

export async function listFilesDeep(
  root: string,
  matches: (name: string) => boolean,
): Promise<string[]> {
  const entries = await readdir(root, {
    recursive: true,
    withFileTypes: true,
  }).catch(() => []);

  return entries
    .filter((entry) => entry.isFile() && matches(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}
