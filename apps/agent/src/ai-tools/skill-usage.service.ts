import {
  skillUsageName,
  type TSkillUsage,
  type TSkillUsageReport,
} from '@dcc/shared';
import { Injectable } from '@nestjs/common';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { listClaudeHistoryFiles, readClaudeHistory } from './claude-history.js';
import { listCodexHistoryFiles, readCodexHistory } from './codex-history.js';
import { OpencodeHistory } from './opencode-history.js';
import {
  FileUsageCache,
  type TFileUsage,
  type TUsageEvent,
} from './skill-usage.events.js';

type THistory = { events: TUsageEvent[]; firstAt: number | null };

function normalizePath(path: string): string {
  const resolved = resolve(path);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInside(cwd: string, folder: string): boolean {
  const path = relative(normalizePath(folder), normalizePath(cwd));

  return (
    path === '' ||
    (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path))
  );
}

function combine(parts: TFileUsage[]): THistory {
  const starts = parts.flatMap((part) =>
    part.firstAt === null ? [] : [part.firstAt],
  );

  return {
    events: parts.flatMap((part) => part.events),
    firstAt: starts.length > 0 ? Math.min(...starts) : null,
  };
}

function summarize(events: TUsageEvent[]): Record<string, TSkillUsage> {
  const skills: Record<string, TSkillUsage> = {};
  const seenCalls = new Set<string>();

  for (const event of events) {
    if (event.callId) {
      if (seenCalls.has(event.callId)) continue;
      seenCalls.add(event.callId);
    }

    const name = skillUsageName(event.skill);
    const usage = (skills[name] ??= { total: 0, lastUsedAt: null, byTool: {} });

    usage.total += 1;
    usage.byTool[event.tool] = (usage.byTool[event.tool] ?? 0) + 1;

    if (!usage.lastUsedAt || event.at > Date.parse(usage.lastUsedAt)) {
      usage.lastUsedAt = new Date(event.at).toISOString();
    }
  }

  return skills;
}

@Injectable()
export class SkillUsageService {
  private readonly claudeFiles = new FileUsageCache();
  private readonly codexFiles = new FileUsageCache();
  private readonly opencode = new OpencodeHistory();
  private inFlight: Promise<THistory> | null = null;

  async report(
    fresh: boolean,
    projectPath?: string,
  ): Promise<TSkillUsageReport> {
    if (fresh) this.clear();

    const history = await this.collect();
    const events = projectPath
      ? history.events.filter(
          (event) => event.cwd !== null && isInside(event.cwd, projectPath),
        )
      : history.events;

    return {
      skills: summarize(events),
      historySince:
        history.firstAt === null
          ? null
          : new Date(history.firstAt).toISOString(),
      scannedAt: new Date().toISOString(),
    };
  }

  private collect(): Promise<THistory> {
    this.inFlight ??= this.readAll().finally(() => {
      this.inFlight = null;
    });

    return this.inFlight;
  }

  private async readAll(): Promise<THistory> {
    const [claudePaths, codexPaths] = await Promise.all([
      listClaudeHistoryFiles(),
      listCodexHistoryFiles(),
    ]);

    this.claudeFiles.forgetMissing(new Set(claudePaths));
    this.codexFiles.forgetMissing(new Set(codexPaths));

    const parts = await Promise.all([
      ...claudePaths.map((path) =>
        this.claudeFiles.read(path, readClaudeHistory),
      ),
      ...codexPaths.map((path) => this.codexFiles.read(path, readCodexHistory)),
      this.opencode.read(),
    ]);

    return combine(parts);
  }

  private clear(): void {
    this.claudeFiles.clear();
    this.codexFiles.clear();
    this.opencode.clear();
  }
}
