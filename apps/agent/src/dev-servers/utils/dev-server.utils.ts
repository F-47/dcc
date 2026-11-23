import {
  DEV_SERVER_LOG_LIMIT,
  type TDevServerLog,
  type TPackageManager,
} from '@dcc/shared';
import { stripVTControlCharacters } from 'node:util';

const PORT_FLAGS: Array<{
  pattern: RegExp;
  flags: (port: number) => string[];
}> = [
  {
    pattern: /\bvite\b(?!\s+(?:build|optimize)\b)/,
    flags: (port) => ['--port', String(port), '--strictPort'],
  },
  {
    pattern: /\bnext\s+(dev|start)\b/,
    flags: (port) => ['--port', String(port)],
  },
  {
    pattern: /\b(astro|nuxt|nuxi)\s+dev\b/,
    flags: (port) => ['--port', String(port)],
  },
];

export function buildRunArgs(
  packageManager: TPackageManager,
  script: string,
  scriptCommand: string,
  port: number | undefined,
): string[] {
  const args = ['run', script];
  const tool = PORT_FLAGS.find(({ pattern }) => pattern.test(scriptCommand));

  if (port === undefined || !tool) return args;

  return [
    ...args,
    ...(packageManager === 'npm' ? ['--'] : []),
    ...tool.flags(port),
  ];
}

const LOCAL_URL_PATTERN =
  /(https?):\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d+)/;

export function findLocalUrl(output: string): URL | null {
  const match = LOCAL_URL_PATTERN.exec(stripVTControlCharacters(output));

  return match ? new URL(`${match[1]}://localhost:${match[2]}`) : null;
}

const MAX_PENDING_LENGTH = 10_000;

export type TLogStream = TDevServerLog['stream'];

export type TLogBuffer = {
  logs: TDevServerLog[];
  pending: Record<TLogStream, string>;
  nextSeq: number;
};

export function createLogBuffer(previous?: TLogBuffer): TLogBuffer {
  return {
    logs: [...(previous?.logs ?? [])],
    pending: { stdout: '', stderr: '' },
    nextSeq: previous?.nextSeq ?? 1,
  };
}

export function appendOutput(
  buffer: TLogBuffer,
  stream: TLogStream,
  chunk: string,
): TDevServerLog[] {
  const lines = (buffer.pending[stream] + chunk).split(/\r?\n/);
  const unfinished = lines.pop() ?? '';

  // Output without newlines (progress bars) must not grow forever.
  if (unfinished.length > MAX_PENDING_LENGTH) {
    lines.push(unfinished);
    buffer.pending[stream] = '';
  } else {
    buffer.pending[stream] = unfinished;
  }

  return pushLogs(buffer, stream, lines);
}

export function flushPending(buffer: TLogBuffer): TDevServerLog[] {
  return (['stdout', 'stderr'] as const).flatMap((stream) => {
    const unfinished = buffer.pending[stream];
    buffer.pending[stream] = '';

    return pushLogs(buffer, stream, [unfinished]);
  });
}

function pushLogs(
  buffer: TLogBuffer,
  stream: TLogStream,
  lines: string[],
): TDevServerLog[] {
  const timestamp = new Date().toISOString();
  const added = lines
    .map((line) => stripVTControlCharacters(line))
    .filter((text) => text.trim() !== '')
    .map((text) => ({ seq: buffer.nextSeq++, stream, text, timestamp }));

  buffer.logs = [...buffer.logs, ...added].slice(-DEV_SERVER_LOG_LIMIT);

  return added;
}
