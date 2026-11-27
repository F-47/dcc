import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { shellQuote } from './run-tool.js';

// Git runs a quoted command with its own shell, which on Windows is not on PATH.
function printThroughGit(quoted: string) {
  return execFileSync(
    'git',
    ['-c', `alias.dcc-print=!printf %s ${quoted}`, 'dcc-print'],
    { encoding: 'utf8' },
  );
}

describe('shellQuote', () => {
  it('closes, escapes and reopens the quotes around a single quote', () => {
    expect(shellQuote("it's")).toBe(`'it'\\''s'`);
  });

  it.each([
    "C:/Users/o'brien/gh.exe",
    "a''b",
    "'starts and ends'",
    'C:/Program Files/GitHub CLI/gh.exe',
    'no $HOME, `commands` or "quotes" expand',
  ])('gives the shell back exactly %s', (value) => {
    expect(printThroughGit(shellQuote(value))).toBe(value);
  });
});
