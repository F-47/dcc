import { z } from "zod";
import type { TAiToolId } from "./tools.js";

export type TTokenBreakdown = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

export type TModelUsage = {
  model: string;
  tokens: number;
};

export type TAiPlan = {
  label: string;
  since: string | null;
};

export type TDailyTokens = {
  date: string;
  tokens: number;
};

export type TAiToolUsage = {
  tool: TAiToolId;
  readable: boolean;
  totalTokens: number;
  breakdown: TTokenBreakdown | null;
  costUsd: number | null;
  sessions: number;
  models: TModelUsage[];
  daily: TDailyTokens[];
  plan: TAiPlan | null;
  historySince: string | null;
};

export type TAiUsageReport = {
  days: number;
  since: string;
  tools: TAiToolUsage[];
  scannedAt: string;
};

export const AI_USAGE_DAYS = [1, 7, 30] as const;

export const aiUsageQuerySchema = z.object({
  days: z.coerce
    .number()
    .refine((days) => (AI_USAGE_DAYS as readonly number[]).includes(days), "Days must be 1, 7 or 30")
    .default(30),
  fresh: z.stringbool().default(false),
});

export type TAiUsageQuery = z.infer<typeof aiUsageQuerySchema>;
