import { BadRequestException } from '@nestjs/common';
import { isMap, parse, parseDocument } from 'yaml';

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

export function setFrontMatterValue(
  content: string,
  key: string,
  value: string | null,
): string {
  const match = FRONT_MATTER.exec(content);
  const document = parseDocument(match?.[1] ?? '');

  if (
    (!match && /^---\r?\n/.test(content)) ||
    document.errors.length > 0 ||
    (document.contents && !isMap(document.contents))
  ) {
    throw new BadRequestException(
      "The settings at the top of this file aren't valid YAML. Fix them by hand first.",
    );
  }

  if (value === null) document.delete(key);
  else document.set(key, value);

  return `---
${document.toString({ lineWidth: 0 })}---
${content.slice(match?.[0].length ?? 0)}`;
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
