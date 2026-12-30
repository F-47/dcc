import type { TTokenBreakdown } from '@deveye/shared';

export type TTokenRecord = {
  key: string;
  at: number;
  sessionId: string;
  cwd: string | null;
  model: string;
  total: number;
  breakdown: TTokenBreakdown | null;
  costUsd: number | null;
};

export type TTokenHistory = {
  records: TTokenRecord[];
  firstAt: number | null;
};

export const NO_TOKENS: TTokenHistory = { records: [], firstAt: null };

export function numberOr0(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function sumBreakdown(breakdown: TTokenBreakdown): number {
  return (
    breakdown.input +
    breakdown.output +
    breakdown.cacheRead +
    breakdown.cacheWrite
  );
}
