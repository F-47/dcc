import { forEachEntryWith } from '../history-files.js';
import {
  numberOr0,
  sumBreakdown,
  type TTokenHistory,
  type TTokenRecord,
} from '../token-records.js';

type TCodexUsage = {
  input_tokens?: unknown;
  cached_input_tokens?: unknown;
  cache_write_input_tokens?: unknown;
  output_tokens?: unknown;
  total_tokens?: unknown;
};

type TPayload = {
  type?: unknown;
  id?: unknown;
  cwd?: unknown;
  model?: unknown;
  info?: {
    last_token_usage?: TCodexUsage;
    total_token_usage?: TCodexUsage;
  } | null;
};

const MARKERS = ['"session_meta"', '"turn_context"', '"token_count"'];

export async function readCodexTokens(path: string): Promise<TTokenHistory> {
  const records: TTokenRecord[] = [];
  let sessionId: string | null = null;
  let cwd: string | null = null;
  let model = 'unknown';

  const firstAt = await forEachEntryWith(path, MARKERS, (entry, at) => {
    const payload = (entry.payload ?? {}) as TPayload;

    // A subagent's file also holds a copy of its parent's session_meta, after its own.
    if (entry.type === 'session_meta' && sessionId === null) {
      sessionId = String(payload.id);
      if (typeof payload.cwd === 'string') cwd = payload.cwd;
    }

    if (entry.type === 'turn_context' && typeof payload.model === 'string') {
      model = payload.model;
    }

    const usage = payload.info?.last_token_usage;
    if (payload.type !== 'token_count' || !usage) return;

    const breakdown = toBreakdown(usage);
    const session = sessionId ?? path;
    const totalSoFar = numberOr0(payload.info?.total_token_usage?.total_tokens);

    records.push({
      // Codex can report the same request twice, with an unchanged total.
      key: `codex:${session}:${totalSoFar}`,
      at,
      sessionId: session,
      cwd,
      model,
      total: sumBreakdown(breakdown),
      breakdown,
      costUsd: null,
    });
  });

  return { records, firstAt };
}

function toBreakdown(usage: TCodexUsage) {
  const cacheRead = numberOr0(usage.cached_input_tokens);
  const cacheWrite = numberOr0(usage.cache_write_input_tokens);

  return {
    // Unlike Claude Code, Codex counts the cache as part of the input.
    input: Math.max(0, numberOr0(usage.input_tokens) - cacheRead - cacheWrite),
    output: numberOr0(usage.output_tokens),
    cacheRead,
    cacheWrite,
  };
}
