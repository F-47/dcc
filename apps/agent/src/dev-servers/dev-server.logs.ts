import { DEV_SERVER_LOG_LIMIT, type TDevServerLog } from '@deveye/shared';
import { stripVTControlCharacters } from 'node:util';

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
