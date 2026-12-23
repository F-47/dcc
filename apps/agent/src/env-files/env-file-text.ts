import { BadRequestException } from '@nestjs/common';

export const ENV_EXAMPLE_NAMES = [
  '.env.example',
  '.env.sample',
  '.env.template',
  '.env.dist',
];

const ASSIGNMENT =
  /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_.-]*)(\s*=\s*)(.*)$/;
const PLAIN_VALUE = /^[^\s#'"`\\]*$/;
const QUOTED = /'(?:\\'|[^'])*'|"(?:\\"|[^"])*"|`(?:\\`|[^`])*`/.source;
const QUOTED_VALUE = new RegExp(`^(?:${QUOTED})`);
const TRAILING_COMMENT = new RegExp(`^(?:${QUOTED}|.*?)((?:^|\\s+)#.*)?$`);

export function isEnvFileName(name: string) {
  return /^\.env(\.[\w.-]+)?$/.test(name) && !ENV_EXAMPLE_NAMES.includes(name);
}

export function setEnvValue(text: string, key: string, value: string) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const index = lines.findLastIndex(
    (line) => ASSIGNMENT.exec(line)?.[2] === key,
  );

  if (index === -1) {
    const end = lines.at(-1) === '' ? lines.length - 1 : lines.length;
    lines.splice(end, 0, `${key}=${formatEnvValue(value)}`);
    if (lines.at(-1) !== '') lines.push('');
    return lines.join(eol);
  }

  const [, prefix, , separator, firstLine] = ASSIGNMENT.exec(lines[index])!;
  const rest = [firstLine, ...lines.slice(index + 1)].join('\n');
  const lineCount = QUOTED_VALUE.exec(rest)?.[0].split('\n').length ?? 1;
  const current = rest.split('\n').slice(0, lineCount).join('\n');
  const comment = TRAILING_COMMENT.exec(current)?.[1]?.trim();
  const assignment = `${prefix}${key}${separator}${formatEnvValue(value)}`;
  lines.splice(
    index,
    lineCount,
    comment ? `${assignment} ${comment}` : assignment,
  );

  return lines.join(eol);
}

// dotenv only turns \n back into a line break inside double quotes, and never unescapes quotes.
function formatEnvValue(value: string) {
  if (PLAIN_VALUE.test(value)) return value;
  const hasLineBreak = /[\r\n]/.test(value);
  if (!hasLineBreak && !value.includes("'")) return `'${value}'`;
  if (!value.includes('"')) return `"${value.replace(/\r?\n/g, '\\n')}"`;
  if (!hasLineBreak && !value.includes('`')) return `\`${value}\``;

  throw new BadRequestException(
    'This value mixes quotes and line breaks in a way a .env file cannot hold.',
  );
}
