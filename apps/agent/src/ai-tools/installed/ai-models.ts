import {
  FIXED_SUBAGENT_MODELS,
  type TAiToolId,
  type TSubagentModelOption,
} from '@deveye/shared';
import {
  listCodexModels,
  listOpenCodeModels,
} from '../subagents/subagent-models.js';
import { findCommand, runAiTool } from './installed-ai-tools.js';

const TIMEOUT_MS = 20_000;
const TTL_MS = 10 * 60_000;

let antigravityCache: { at: number; models: TSubagentModelOption[] } | null =
  null;

const MODEL_LISTS: Record<TAiToolId, () => Promise<TSubagentModelOption[]>> = {
  'claude-code': () =>
    Promise.resolve(FIXED_SUBAGENT_MODELS['claude-code'] ?? []),
  opencode: listOpenCodeModels,
  codex: listCodexModels,
  antigravity: listAntigravityModels,
};

export function listAiModels(tool: TAiToolId): Promise<TSubagentModelOption[]> {
  return MODEL_LISTS[tool]();
}

async function listAntigravityModels(): Promise<TSubagentModelOption[]> {
  if (antigravityCache && Date.now() - antigravityCache.at < TTL_MS) {
    return antigravityCache.models;
  }

  const path = await findCommand('agy');
  if (!path) return [];

  const output = await runAiTool(path, ['models'], TIMEOUT_MS).catch(() => '');
  const models = output
    .split(/\r?\n/)
    .map((line) => line.split('\t'))
    .filter(([value, label]) => value && label)
    .map(([value, label]) => ({ value, label }));

  if (models.length > 0) antigravityCache = { at: Date.now(), models };
  return models;
}
