import type { TAiToolId, TSubagentCreate } from '@deveye/shared';
import { BadRequestException } from '@nestjs/common';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { stringify as stringifyYaml } from 'yaml';
import {
  setFrontMatterValue,
  splitFrontMatter,
  textOrNull,
} from '../config-files/front-matter.js';
import { setTomlValue } from '../config-files/toml-edit.js';

export type TSubagentContent = {
  name: string | null;
  description: string | null;
  model: string | null;
  effort: string | null;
  instructions: string;
};

export function readSubagentContent(
  text: string,
  tool: TAiToolId,
): TSubagentContent {
  if (tool === 'codex') return readToml(text);

  const { data, body } = splitFrontMatter(text);
  const model = textOrNull(data.model);
  // OpenCode writes the effort into the model, like `openai/gpt-6#high`.
  const [openCodeModel, openCodeEffort = null] = model?.split('#') ?? [null];

  return {
    name: textOrNull(data.name),
    description: textOrNull(data.description),
    model: tool === 'opencode' ? openCodeModel : model,
    effort: tool === 'opencode' ? openCodeEffort : textOrNull(data.effort),
    instructions: body.trim(),
  };
}

export function writeSubagentContent(agent: TSubagentCreate): string {
  const { tool, model, effort } = agent;

  if (tool === 'codex') {
    return stringifyToml({
      name: agent.name,
      description: agent.description,
      ...(model && { model }),
      ...(effort && { model_reasoning_effort: effort }),
      developer_instructions: agent.instructions,
    });
  }

  const frontMatter =
    tool === 'opencode'
      ? {
          description: agent.description,
          mode: 'subagent',
          ...(model && { model: openCodeModelName(model, effort) }),
        }
      : {
          name: agent.name,
          description: agent.description,
          ...(model && { model }),
          ...(effort && { effort }),
        };

  return `---\n${stringifyYaml(frontMatter)}---\n\n${agent.instructions}\n`;
}

export function setSubagentEffort(
  text: string,
  tool: TAiToolId,
  effort: string | null,
): string {
  if (tool === 'codex') {
    return setTomlValue(text, { key: 'model_reasoning_effort', value: effort });
  }
  if (tool !== 'opencode') return setFrontMatterValue(text, 'effort', effort);

  const { model } = readSubagentContent(text, tool);
  if (!model) {
    throw new BadRequestException(
      'OpenCode keeps the effort with the model, and this subagent has no model of its own.',
    );
  }
  return setFrontMatterValue(text, 'model', openCodeModelName(model, effort));
}

function openCodeModelName(model: string, effort: string | null): string {
  return effort ? `${model}#${effort}` : model;
}

function readToml(text: string): TSubagentContent {
  let data: Record<string, unknown>;

  try {
    data = parseToml(text);
  } catch {
    return {
      name: null,
      description: null,
      model: null,
      effort: null,
      instructions: '',
    };
  }

  return {
    name: textOrNull(data.name),
    description: textOrNull(data.description),
    model: textOrNull(data.model),
    effort: textOrNull(data.model_reasoning_effort),
    instructions: textOrNull(data.developer_instructions) ?? '',
  };
}
