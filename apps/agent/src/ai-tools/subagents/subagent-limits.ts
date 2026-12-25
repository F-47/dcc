import type { TSubagentLimit, TSubagentLimitTool } from '@dcc/shared';
import { BadRequestException } from '@nestjs/common';
import { applyEdits, modify } from 'jsonc-parser';
import { readFile, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { nullIfMissing } from '../../common/file-checks.js';
import { writeText } from '../../common/text-file.js';
import {
  isRecord,
  parseStrictJsonc,
  readConfigFile,
  type TRecord,
} from '../config-files/config-file.js';
import { setTomlValue } from '../config-files/toml-edit.js';
import { codexHome } from '../history/codex/skill-uses.js';

type TLimitSetting = {
  path: () => string;
  parse: (text: string) => unknown;
  read: (config: TRecord) => unknown;
  write: (text: string, limit: number | null) => string;
};

const CLAUDE_LIMIT = 'CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS';
const CODEX_LIMIT = 'max_concurrent_threads_per_session';
const CODEX_OLD_LIMIT = 'max_threads';

const LIMIT_SETTINGS: Record<TSubagentLimitTool, TLimitSetting> = {
  'claude-code': {
    path: () => join(homedir(), '.claude', 'settings.json'),
    parse: parseStrictJsonc,
    read: ({ env }) => (isRecord(env) ? env[CLAUDE_LIMIT] : null),
    write: writeClaudeLimit,
  },
  codex: {
    path: () => join(codexHome(), 'config.toml'),
    parse: parseToml,
    read: ({ agents }) =>
      isRecord(agents)
        ? (agents[CODEX_LIMIT] ?? agents[CODEX_OLD_LIMIT])
        : null,
    write: (text, limit) =>
      setTomlValue(
        setTomlValue(text, {
          table: 'agents',
          key: CODEX_OLD_LIMIT,
          value: null,
        }),
        { table: 'agents', key: CODEX_LIMIT, value: limit },
      ),
  },
};

export function listSubagentLimits(): Promise<TSubagentLimit[]> {
  return Promise.all([
    readSubagentLimit('claude-code'),
    readSubagentLimit('codex'),
  ]);
}

export async function setSubagentLimit(
  tool: TSubagentLimitTool,
  limit: number | null,
): Promise<TSubagentLimit> {
  const { path, write } = LIMIT_SETTINGS[tool];
  // Follows a linked settings file, so saving doesn't replace the link.
  const file = await realpath(path()).catch(() => path());
  const text = (await readFile(file, 'utf8').catch(nullIfMissing)) ?? '';
  const mode = (await stat(file).catch(nullIfMissing))?.mode ?? 0o600;

  await writeText(file, write(text, limit), mode);
  return readSubagentLimit(tool);
}

async function readSubagentLimit(
  tool: TSubagentLimitTool,
): Promise<TSubagentLimit> {
  const { path, parse, read } = LIMIT_SETTINGS[tool];
  const { data, unreadable } = await readConfigFile(path(), parse);
  const limit = Number(data && read(data));

  return {
    tool,
    path: path(),
    limit: Number.isInteger(limit) && limit > 0 ? limit : null,
    unreadable,
  };
}

function writeClaudeLimit(text: string, limit: number | null): string {
  const settings = text.trim() ? text : '{}\n';
  try {
    parseStrictJsonc(settings);
  } catch {
    throw new BadRequestException(
      "Claude Code's settings.json isn't valid JSON. Fix it by hand first.",
    );
  }

  const value = limit === null ? undefined : String(limit);
  return applyEdits(
    settings,
    modify(settings, ['env', CLAUDE_LIMIT], value, {
      formattingOptions: { insertSpaces: true, tabSize: 2 },
    }),
  );
}
