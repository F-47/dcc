import {
  FIXED_SUBAGENT_MODELS,
  type TAiToolId,
  type TSubagentModelOption,
} from '@deveye/shared';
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
let openCodeModels: {
  at: number;
  list: Promise<TSubagentModelOption[]>;
} | null = null;

export async function listSubagentModels(
  tool: TAiToolId,
): Promise<TSubagentModelOption[]> {
  if (tool === 'opencode') return listOpenCodeModels();
  if (tool === 'codex') return listCodexModels();
  return FIXED_SUBAGENT_MODELS[tool] ?? [];
}

export async function listOpenCodeModels(): Promise<TSubagentModelOption[]> {
  if (
    openCodeModels &&
    Date.now() - openCodeModels.at < OPENCODE_MODELS_TTL_MS
  ) {
    return openCodeModels.list;
  }

  const path = await findCommand('opencode');
  if (!path) return [];

  openCodeModels = { at: Date.now(), list: readOpenCodeModels(path) };
  const models = await openCodeModels.list;
  if (models.length === 0) openCodeModels = null;
  return models;
}

async function readOpenCodeModels(
  path: string,
): Promise<TSubagentModelOption[]> {
  try {
    const stdout = await runAiTool(
      path,
      ['api', 'GET', '/api/model'],
      OPENCODE_MODELS_TIMEOUT_MS,
    );
    const { data } = JSON.parse(stdout) as { data: TOpenCodeModel[] };

    return data
      .map(({ providerID, id, variants = [] }) => ({
        value: `${providerID}/${id}`,
        label: `${providerID}/${id}`,
        efforts: variants.map((variant) => variant.id),
      }))
      .sort((a, b) => a.value.localeCompare(b.value));
  } catch {
    // OpenCode 1 has no `api` command, and lists its models without efforts.
    return readOpenCodeModelNames(path);
  }
}

async function readOpenCodeModelNames(
  path: string,
): Promise<TSubagentModelOption[]> {
  try {
    const stdout = await runAiTool(
      path,
      ['models'],
      OPENCODE_MODELS_TIMEOUT_MS,
    );

    return stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => OPENCODE_MODEL_LINE.test(line))
      .map((model) => ({ value: model, label: model }));
  } catch (error) {
    logger.warn(`Couldn't list OpenCode models: ${String(error)}`);
    return [];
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
