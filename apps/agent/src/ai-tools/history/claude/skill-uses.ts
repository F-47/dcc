import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  forEachEntryWith,
  listFilesDeep,
  type TFileUsage,
  type TUsageEvent,
} from '../history-files.js';

const SKILL_MARKERS = ['"name":"Skill"', '<command-name>/'];
const COMMAND_PATTERN = /<command-name>\/([\w:.-]+)<\/command-name>/g;

export function listClaudeHistoryFiles(): Promise<string[]> {
  return listFilesDeep(join(homedir(), '.claude', 'projects'), (name) =>
    name.endsWith('.jsonl'),
  );
}

export async function readClaudeHistory(path: string): Promise<TFileUsage> {
  const events: TUsageEvent[] = [];

  const firstAt = await forEachEntryWith(path, SKILL_MARKERS, (entry, at) => {
    const cwd = typeof entry.cwd === 'string' ? entry.cwd : null;

    for (const { skill, callId } of findSkillCalls(entry)) {
      events.push({ tool: 'claude-code', skill, at, cwd, callId });
    }
  });

  return { events, firstAt };
}

type TSkillCall = { skill: string; callId?: string };

function commandCalls(text: string): TSkillCall[] {
  return [...text.matchAll(COMMAND_PATTERN)].map((match) => ({
    skill: match[1],
  }));
}

function findSkillCalls(entry: Record<string, unknown>): TSkillCall[] {
  const message = entry.message as { content?: unknown } | undefined;
  const content = message?.content;

  if (typeof content === 'string') return commandCalls(content);

  if (!Array.isArray(content)) return [];

  return content.flatMap((block: unknown) => {
    const item = block as {
      type?: unknown;
      id?: unknown;
      name?: unknown;
      input?: { skill?: unknown };
      text?: unknown;
    };

    if (item.type === 'tool_use' && item.name === 'Skill') {
      return typeof item.input?.skill === 'string'
        ? [
            {
              skill: item.input.skill,
              callId: typeof item.id === 'string' ? item.id : undefined,
            },
          ]
        : [];
    }

    if (item.type === 'text' && typeof item.text === 'string') {
      return commandCalls(item.text);
    }

    return [];
  });
}
