import type { TAiToolId } from '@deveye/shared';
import { createReadStream } from 'node:fs';
import { readdir } from 'node:fs/promises';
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

const NEWLINE = 10;

// History files hold hundreds of MB, mostly tool output, so only lines with a marker are decoded.
export async function forEachEntryWith(
  path: string,
  markers: string[],
  onEntry: (entry: Record<string, unknown>, at: number) => void,
): Promise<number | null> {
  let firstAt: number | null = null;
  let unfinished: Buffer[] = [];

  const scan = (block: Buffer) => {
    firstAt ??= findFirstTime(block);

    for (const line of linesWith(block, markers)) {
      const entry = parseJson(line);
      const at = toTime(entry?.timestamp);
      if (entry && at !== null) onEntry(entry, at);
    }
  };

  const chunks = createReadStream(path, {
    highWaterMark: 256 * 1024,
  }) as AsyncIterable<Buffer>;

  for await (const chunk of chunks) {
    const end = chunk.lastIndexOf(NEWLINE) + 1;

    if (end === 0) {
      unfinished.push(chunk);
      continue;
    }

    scan(Buffer.concat([...unfinished, chunk.subarray(0, end)]));
    unfinished = [chunk.subarray(end)];
  }

  scan(Buffer.concat(unfinished));

  return firstAt;
}

function lineEnd(block: Buffer, from: number): number {
  const end = block.indexOf(NEWLINE, from);

  return end === -1 ? block.length : end;
}

function linesWith(block: Buffer, markers: string[]): string[] {
  const lines = new Map<number, number>();

  for (const marker of markers) {
    let at = block.indexOf(marker);

    while (at !== -1) {
      const end = lineEnd(block, at);
      lines.set(block.lastIndexOf(NEWLINE, at) + 1, end);
      at = block.indexOf(marker, end);
    }
  }

  return [...lines]
    .sort(([a], [b]) => a - b)
    .map(([start, end]) => block.toString('utf8', start, end));
}

function findFirstTime(block: Buffer): number | null {
  for (let start = 0; start < block.length;) {
    const end = lineEnd(block, start);
    const at = toTime(parseJson(block.toString('utf8', start, end))?.timestamp);
    if (at !== null) return at;

    start = end + 1;
  }

  return null;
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
