import { forEachJsonLine, parseJson, toTime } from '../history-files.js';
import {
  numberOr0,
  sumBreakdown,
  type TTokenHistory,
  type TTokenRecord,
} from '../token-records.js';

type TClaudeUsage = {
  input_tokens?: unknown;
  output_tokens?: unknown;
  cache_read_input_tokens?: unknown;
  cache_creation_input_tokens?: unknown;
};

type TClaudeMessage = { id?: unknown; model?: unknown; usage?: TClaudeUsage };

export async function readClaudeTokens(path: string): Promise<TTokenHistory> {
  const records: TTokenRecord[] = [];
  let firstAt: number | null = null;

  await forEachJsonLine(path, (line) => {
    const hasUsage = line.includes('"usage"');
    if (firstAt !== null && !hasUsage) return;

    const entry = parseJson(line);
    const at = toTime(entry?.timestamp);
    if (!entry || at === null) return;

    firstAt ??= at;

    const record = toRecord(entry, at);
    if (record) records.push(record);
  });

  return { records, firstAt };
}

function toRecord(
  entry: Record<string, unknown>,
  at: number,
): TTokenRecord | null {
  const message = entry.message as TClaudeMessage | undefined;
  const usage = message?.usage;

  if (entry.type !== 'assistant' || !usage) return null;

  const breakdown = {
    input: numberOr0(usage.input_tokens),
    output: numberOr0(usage.output_tokens),
    cacheRead: numberOr0(usage.cache_read_input_tokens),
    cacheWrite: numberOr0(usage.cache_creation_input_tokens),
  };

  return {
    // Claude Code writes one line per content block, each repeating the reply's usage.
    key: `claude-code:${String(message.id)}:${String(entry.requestId)}`,
    at,
    sessionId: String(entry.sessionId),
    cwd: typeof entry.cwd === 'string' ? entry.cwd : null,
    model: typeof message.model === 'string' ? message.model : 'unknown',
    total: sumBreakdown(breakdown),
    breakdown,
    costUsd: null,
  };
}
