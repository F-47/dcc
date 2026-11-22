import type { TPackageManager } from '@dcc/shared';
import { stripVTControlCharacters } from 'node:util';

const PORT_FLAGS: Array<{
  pattern: RegExp;
  flags: (port: number) => string[];
}> = [
  {
    pattern: /\bvite\b(?!\s+(?:build|optimize)\b)/,
    flags: (port) => ['--port', String(port), '--strictPort'],
  },
  {
    pattern: /\bnext\s+(dev|start)\b/,
    flags: (port) => ['--port', String(port)],
  },
  {
    pattern: /\b(astro|nuxt|nuxi)\s+dev\b/,
    flags: (port) => ['--port', String(port)],
  },
];

export function buildRunArgs(
  packageManager: TPackageManager,
  script: string,
  scriptCommand: string,
  port: number | undefined,
): string[] {
  const args = ['run', script];
  const tool = PORT_FLAGS.find(({ pattern }) => pattern.test(scriptCommand));

  if (port === undefined || !tool) return args;

  return [
    ...args,
    ...(packageManager === 'npm' ? ['--'] : []),
    ...tool.flags(port),
  ];
}

const LOCAL_URL_PATTERN =
  /(https?):\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d+)/;

export function findLocalUrl(output: string): URL | null {
  const match = LOCAL_URL_PATTERN.exec(stripVTControlCharacters(output));

  return match ? new URL(`${match[1]}://localhost:${match[2]}`) : null;
}

const OUTPUT_LINE_LIMIT = 50;

export function appendOutput(lines: string[], chunk: string): void {
  const [first = '', ...rest] = stripVTControlCharacters(chunk).split(/\r?\n/);

  if (lines.length === 0) lines.push('');
  lines[lines.length - 1] += first;
  lines.push(...rest);

  if (lines.length > OUTPUT_LINE_LIMIT + 1) {
    lines.splice(0, lines.length - OUTPUT_LINE_LIMIT - 1);
  }
}

export function completeLines(lines: string[]): string[] {
  return lines.filter((line) => line.trim() !== '');
}
