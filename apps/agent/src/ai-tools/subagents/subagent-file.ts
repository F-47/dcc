import type { TSubagentCreate } from '@dcc/shared';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { stringify as stringifyYaml } from 'yaml';
import { splitFrontMatter, textOrNull } from '../config-files/front-matter.js';

export type TSubagentContent = {
  name: string | null;
  description: string | null;
  model: string | null;
  instructions: string;
};

export function readSubagentContent(
  text: string,
  extension: '.md' | '.toml',
): TSubagentContent {
  if (extension === '.toml') return readToml(text);

  const { data, body } = splitFrontMatter(text);

  return {
    name: textOrNull(data.name),
    description: textOrNull(data.description),
    model: textOrNull(data.model),
    instructions: body.trim(),
  };
}

export function writeSubagentContent(agent: TSubagentCreate): string {
  const { tool, model } = agent;

  if (tool === 'codex') {
    return stringifyToml({
      name: agent.name,
      description: agent.description,
      ...(model && { model }),
      developer_instructions: agent.instructions,
    });
  }

  const frontMatter =
    tool === 'opencode'
      ? { description: agent.description, mode: 'subagent' }
      : { name: agent.name, description: agent.description };
  if (model) Object.assign(frontMatter, { model });

  return `---\n${stringifyYaml(frontMatter)}---\n\n${agent.instructions}\n`;
}

function readToml(text: string): TSubagentContent {
  let data: Record<string, unknown>;

  try {
    data = parseToml(text);
  } catch {
    return { name: null, description: null, model: null, instructions: '' };
  }

  return {
    name: textOrNull(data.name),
    description: textOrNull(data.description),
    model: textOrNull(data.model),
    instructions: textOrNull(data.developer_instructions) ?? '',
  };
}
