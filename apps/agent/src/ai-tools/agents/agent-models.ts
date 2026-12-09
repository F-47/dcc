import {
  FIXED_AGENT_MODELS,
  type TAgentModelOption,
  type TAgentModels,
} from '@dcc/shared';
import { Logger } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { codexHome } from '../history/codex/skill-uses.js';
import { findCommand, runAiTool } from '../installed-ai-tools.js';

const OPENCODE_MODELS_TIMEOUT_MS = 20_000;
const OPENCODE_MODELS_TTL_MS = 10 * 60_000;
const OPENCODE_MODEL_LINE = /^[\w.-]+\/\S+$/;

type TCodexModel = {
  slug?: unknown;
  display_name?: unknown;
  visibility?: unknown;
};

const logger = new Logger('AgentModels');
let openCodeCache: { at: number; models: TAgentModelOption[] } | null = null;

export async function listAgentModels(): Promise<TAgentModels> {
  const [opencode, codex] = await Promise.all([
    listOpenCodeModels(),
    listCodexModels(),
  ]);

  return {
    'claude-code': FIXED_AGENT_MODELS['claude-code'] ?? [],
    opencode,
    codex,
    antigravity: FIXED_AGENT_MODELS.antigravity ?? [],
  };
}

async function listOpenCodeModels(): Promise<TAgentModelOption[]> {
  if (openCodeCache && Date.now() - openCodeCache.at < OPENCODE_MODELS_TTL_MS) {
    return openCodeCache.models;
  }

  const path = await findCommand('opencode');
  if (!path) return [];

  try {
    const stdout = await runAiTool(
      path,
      ['models'],
      OPENCODE_MODELS_TIMEOUT_MS,
    );
    const models = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => OPENCODE_MODEL_LINE.test(line))
      .map((model) => ({ value: model, label: model }));

    openCodeCache = { at: Date.now(), models };
    return models;
  } catch (error) {
    logger.warn(`Couldn't list OpenCode models: ${String(error)}`);
    return [];
  }
}

// Codex keeps the models offered to this account in a local cache file.
async function listCodexModels(): Promise<TAgentModelOption[]> {
  let text: string;

  try {
    text = await readFile(join(codexHome(), 'models_cache.json'), 'utf8');
  } catch {
    return [];
  }

  try {
    const { models } = JSON.parse(text) as { models?: TCodexModel[] };

    return (models ?? [])
      .filter((model) => model.visibility === 'list')
      .filter((model) => typeof model.slug === 'string')
      .map((model) => ({
        value: model.slug as string,
        label:
          typeof model.display_name === 'string'
            ? model.display_name
            : (model.slug as string),
      }));
  } catch (error) {
    logger.warn(`Couldn't read Codex models: ${String(error)}`);
    return [];
  }
}
