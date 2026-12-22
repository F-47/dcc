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
const QUOTES = `"'\``;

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

  const [, prefix, , separator, current] = ASSIGNMENT.exec(lines[index])!;
  if (isMultilineStart(current)) {
    throw new BadRequestException(
      `${key} spans several lines, so edit it in the file itself.`,
    );
  }
  lines[index] = `${prefix}${key}${separator}${formatEnvValue(value)}`;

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

function isMultilineStart(value: string) {
  const quote = value[0];
  return Boolean(quote) && QUOTES.includes(quote) && !value.includes(quote, 1);
}
