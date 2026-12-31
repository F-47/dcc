import type {
  TAiPlan,
  TAiToolId,
  TAiToolUsage,
  TAiUsageReport,
  TDailyTokens,
  TModelUsage,
  TTokenBreakdown,
} from '@deveye/shared';
import { Injectable } from '@nestjs/common';
import { resolve } from 'node:path';
import { ProjectsService } from '../projects/projects.service.js';
import { listClaudeHistoryFiles } from './history/claude/skill-uses.js';
import { readClaudePlan } from './history/claude/plan.js';
import { readClaudeTokens } from './history/claude/tokens.js';
import { readCodexPlan } from './history/codex/plan.js';
import { listCodexHistoryFiles } from './history/codex/skill-uses.js';
import { readCodexTokens } from './history/codex/tokens.js';
import { FileCache } from './file-cache.js';
import { OpencodeCache } from './history/opencode/database.js';
import { isInsideFolder } from './history/session-folder.js';
import {
  NO_TOKENS,
  type TTokenHistory,
  type TTokenRecord,
} from './history/token-records.js';

const TOP_MODELS = 5;

type TRange = { since: number; days: string[] };

@Injectable()
export class AiUsageService {
  private readonly claudeFiles = new FileCache<TTokenHistory>(NO_TOKENS);
  private readonly codexFiles = new FileCache<TTokenHistory>(NO_TOKENS);
  private readonly opencode = new OpencodeCache('tokens', NO_TOKENS);

  constructor(private readonly projectsService: ProjectsService) {}

  async report(
    days: number,
    fresh: boolean,
    folder?: string,
  ): Promise<TAiUsageReport> {
    if (fresh) {
      this.claudeFiles.clear();
      this.codexFiles.clear();
      this.opencode.clear();
    }

    const range = lastDays(days);
    const inFolder = (history: TTokenHistory) =>
      folder ? onlyInFolder(history, folder) : history;
    const [claude, opencode, codex, claudePlan, codexPlan] = await Promise.all([
      readFiles(this.claudeFiles, listClaudeHistoryFiles, readClaudeTokens),
      this.opencode.read(),
      readFiles(this.codexFiles, listCodexHistoryFiles, readCodexTokens),
      readClaudePlan(),
      readCodexPlan(),
    ]);

    return {
      days,
      since: new Date(range.since).toISOString(),
      tools: [
        summarize('claude-code', inFolder(claude), range, claudePlan),
        opencode
          ? summarize('opencode', inFolder(opencode), range, null)
          : unreadable('opencode'),
        summarize('codex', inFolder(codex), range, codexPlan),
        unreadable('antigravity'),
      ],
      scannedAt: new Date().toISOString(),
    };
  }

  async projectReport(
    projectId: number,
    days: number,
    fresh: boolean,
  ): Promise<TAiUsageReport> {
    const project = await this.projectsService.findOne(projectId);
    return this.report(days, fresh, resolve(project.path));
  }
}

async function readFiles(
  cache: FileCache<TTokenHistory>,
  list: () => Promise<string[]>,
  parse: (path: string) => Promise<TTokenHistory>,
): Promise<TTokenHistory> {
  const paths = await list();
  cache.forgetMissing(new Set(paths));

  const files = await Promise.all(paths.map((path) => cache.read(path, parse)));
  const starts = files.flatMap((file) =>
    file.firstAt === null ? [] : [file.firstAt],
  );

  return {
    records: files.flatMap((file) => file.records),
    firstAt: starts.length ? Math.min(...starts) : null,
  };
}

function lastDays(count: number): TRange {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (count - 1));

  const days = Array.from({ length: count }, (_, offset) => {
    const day = new Date(start);
    day.setDate(start.getDate() + offset);
    return dayKey(day.getTime());
  });

  return { since: start.getTime(), days };
}

function dayKey(at: number): string {
  const day = new Date(at);
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');

  return `${day.getFullYear()}-${month}-${date}`;
}

function onlyInFolder(history: TTokenHistory, folder: string): TTokenHistory {
  const folders = new Set(history.records.map((record) => record.cwd));
  const inside = new Set(
    [...folders].filter((cwd) => cwd !== null && isInsideFolder(cwd, folder)),
  );

  return {
    records: history.records.filter((record) => inside.has(record.cwd)),
    firstAt: history.firstAt,
  };
}

function summarize(
  tool: TAiToolId,
  history: TTokenHistory,
  range: TRange,
  plan: TAiPlan | null,
): TAiToolUsage {
  const records = uniqueByKey(
    history.records.filter((record) => record.at >= range.since),
  );

  return {
    tool,
    readable: true,
    totalTokens: records.reduce((sum, record) => sum + record.total, 0),
    breakdown: sumBreakdowns(records),
    costUsd: sumCost(records),
    sessions: new Set(records.map((record) => record.sessionId)).size,
    models: topModels(records),
    daily: dailyTokens(records, range.days),
    plan,
    historySince:
      history.firstAt === null ? null : new Date(history.firstAt).toISOString(),
  };
}

function unreadable(tool: TAiToolId): TAiToolUsage {
  return {
    tool,
    readable: false,
    totalTokens: 0,
    breakdown: null,
    costUsd: null,
    sessions: 0,
    models: [],
    daily: [],
    plan: null,
    historySince: null,
  };
}

function uniqueByKey(records: TTokenRecord[]): TTokenRecord[] {
  return [...new Map(records.map((record) => [record.key, record])).values()];
}

function sumBreakdowns(records: TTokenRecord[]): TTokenBreakdown | null {
  if (records.some((record) => !record.breakdown)) return null;

  return records.reduce<TTokenBreakdown>(
    (sum, { breakdown }) => ({
      input: sum.input + (breakdown?.input ?? 0),
      output: sum.output + (breakdown?.output ?? 0),
      cacheRead: sum.cacheRead + (breakdown?.cacheRead ?? 0),
      cacheWrite: sum.cacheWrite + (breakdown?.cacheWrite ?? 0),
    }),
    { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  );
}

function sumCost(records: TTokenRecord[]): number | null {
  const costs = records.flatMap((record) =>
    record.costUsd === null ? [] : [record.costUsd],
  );

  return costs.length ? costs.reduce((sum, cost) => sum + cost, 0) : null;
}

function tokensInAndOut({ breakdown, total }: TTokenRecord): number {
  return breakdown ? breakdown.input + breakdown.output : total;
}

function dailyTokens(records: TTokenRecord[], days: string[]): TDailyTokens[] {
  const byDay = new Map(days.map((day) => [day, 0]));

  for (const record of records) {
    const day = dayKey(record.at);
    const tokens = byDay.get(day);
    if (tokens !== undefined) byDay.set(day, tokens + tokensInAndOut(record));
  }

  return [...byDay].map(([date, tokens]) => ({ date, tokens }));
}

function topModels(records: TTokenRecord[]): TModelUsage[] {
  const byModel = new Map<string, number>();

  for (const record of records) {
    byModel.set(
      record.model,
      (byModel.get(record.model) ?? 0) + tokensInAndOut(record),
    );
  }

  return [...byModel]
    .map(([model, tokens]) => ({ model, tokens }))
    .filter((model) => model.tokens > 0)
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, TOP_MODELS);
}
