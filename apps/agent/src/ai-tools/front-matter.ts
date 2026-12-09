import { parse } from 'yaml';

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

export type TFrontMatter = {
  data: Record<string, unknown>;
  body: string;
};

export function splitFrontMatter(content: string): TFrontMatter {
  const match = FRONT_MATTER.exec(content);
  if (!match) return { data: {}, body: content };

  return {
    data: parseYamlObject(match[1]),
    body: content.slice(match[0].length),
  };
}

export function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function parseYamlObject(text: string): Record<string, unknown> {
  try {
    const data: unknown = parse(text);
    return data && typeof data === 'object'
      ? (data as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
