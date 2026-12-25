import {
  FIXED_SUBAGENT_MODELS,
  type TSubagentModelOption,
  type TSubagentModels,
} from '@dcc/shared';
import { Logger } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { codexHome } from '../history/codex/skill-uses.js';
import { findCommand, runAiTool } from '../installed/installed-ai-tools.js';

const OPENCODE_MODELS_TIMEOUT_MS = 20_000;
const OPENCODE_MODELS_TTL_MS = 10 * 60_000;
const OPENCODE_MODEL_LINE = /^[\w.-]+\/\S+$/;

type TCodexModel = {
  slug?: unknown;
  display_name?: unknown;
  visibility?: unknown;
  supported_reasoning_levels?: { effort: string }[];
};

type TOpenCodeModel = {
  id: string;
  providerID: string;
  variants?: { id: string }[];
};

const logger = new Logger('SubagentModels');
let openCodeCache: { at: number; models: TSubagentModelOption[] } | null = null;

export async function listSubagentModels(): Promise<TSubagentModels> {
  const [opencode, codex] = await Promise.all([
    listOpenCodeModels(),
    listCodexModels(),
  ]);

  return {
    'claude-code': FIXED_SUBAGENT_MODELS['claude-code'] ?? [],
    opencode,
    codex,
    antigravity: FIXED_SUBAGENT_MODELS.antigravity ?? [],
  };
}

export async function listOpenCodeModels(): Promise<TSubagentModelOption[]> {
  if (openCodeCache && Date.now() - openCodeCache.at < OPENCODE_MODELS_TTL_MS) {
    return openCodeCache.models;
  }

  const path = await findCommand('opencode');
  if (!path) return [];

  try {
    const [stdout, efforts] = await Promise.all([
      runAiTool(path, ['models'], OPENCODE_MODELS_TIMEOUT_MS),
      listOpenCodeEfforts(path),
    ]);
    const models = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => OPENCODE_MODEL_LINE.test(line))
      .map((model) => ({
        value: model,
        label: model,
        efforts: efforts.get(model),
      }));

    openCodeCache = { at: Date.now(), models };
    return models;
  } catch (error) {
    logger.warn(`Couldn't list OpenCode models: ${String(error)}`);
    return [];
  }
}

async function listOpenCodeEfforts(
  path: string,
): Promise<Map<string, string[]>> {
  try {
    const stdout = await runAiTool(
      path,
      ['api', 'GET', '/api/model'],
      OPENCODE_MODELS_TIMEOUT_MS,
    );
    const { data } = JSON.parse(stdout) as { data: TOpenCodeModel[] };

    return new Map(
      data.map(({ providerID, id, variants = [] }) => [
        `${providerID}/${id}`,
        variants.map((variant) => variant.id),
      ]),
    );
  } catch (error) {
    // OpenCode 1 has no `api` command; its models still work without efforts.
    logger.warn(`Couldn't list OpenCode efforts: ${String(error)}`);
    return new Map();
  }
}

// Codex keeps the models offered to this account in a local cache file.
export async function listCodexModels(): Promise<TSubagentModelOption[]> {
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
        efforts: model.supported_reasoning_levels?.map(({ effort }) => effort),
      }));
  } catch (error) {
    logger.warn(`Couldn't read Codex models: ${String(error)}`);
    return [];
  }
}
