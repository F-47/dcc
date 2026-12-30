import {
  skillUsageName,
  type TSkillUsage,
  type TSkillUsageReport,
} from '@deveye/shared';
import { Injectable } from '@nestjs/common';
import {
  listClaudeHistoryFiles,
  readClaudeHistory,
} from '../history/claude/skill-uses.js';
import {
  listCodexHistoryFiles,
  readCodexHistory,
} from '../history/codex/skill-uses.js';
import { FileCache } from '../file-cache.js';
import { OpencodeCache } from '../history/opencode/database.js';
import {
  NO_USAGE,
  type TFileUsage,
  type TUsageEvent,
} from '../history/history-files.js';
import { isInsideFolder } from '../history/session-folder.js';

function combine(parts: TFileUsage[]): TFileUsage {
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
  private readonly claudeFiles = new FileCache(NO_USAGE);
  private readonly codexFiles = new FileCache(NO_USAGE);
  private readonly opencode = new OpencodeCache('skills', NO_USAGE);
  private inFlight: Promise<TFileUsage> | null = null;

  async report(
    fresh: boolean,
    projectPath?: string,
  ): Promise<TSkillUsageReport> {
    if (fresh) this.clear();

    const history = await this.collect();
    const events = projectPath
      ? history.events.filter(
          (event) =>
            event.cwd !== null && isInsideFolder(event.cwd, projectPath),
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

  private collect(): Promise<TFileUsage> {
    this.inFlight ??= this.readAll().finally(() => {
      this.inFlight = null;
    });

    return this.inFlight;
  }

  private async readAll(): Promise<TFileUsage> {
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
      this.opencode.read().then((usage) => usage ?? NO_USAGE),
    ]);

    return combine(parts);
  }

  private clear(): void {
    this.claudeFiles.clear();
    this.codexFiles.clear();
    this.opencode.clear();
  }
}
