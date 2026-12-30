import type { TAlias, TAliasShellId } from '@deveye/shared';
import { extname } from 'node:path';
import { findExecutable, shellQuote } from '../common/run-tool.js';

export async function withScriptCommands(
  shell: TAliasShellId,
  aliases: TAlias[],
): Promise<TAlias[]> {
  if (!aliases.some(({ isScript }) => isScript)) return aliases;

  const powerShell = (await findExecutable('pwsh')) ? 'pwsh' : 'powershell';
  return aliases.map((alias) =>
    alias.isScript
      ? { ...alias, command: toRunCommand(shell, alias.command, powerShell) }
      : alias,
  );
}

function toRunCommand(
  shell: TAliasShellId,
  file: string,
  powerShell: string,
): string {
  const path = quotePath(shell, file);
  if (shell === 'pwsh' || shell === 'powershell') return `& ${path}`;

  // No -ExecutionPolicy here: whether scripts may run is the user's choice.
  return extname(file).toLowerCase() === '.ps1'
    ? `${powerShell} -NoLogo -NoProfile -File ${path}`
    : path;
}

function quotePath(shell: TAliasShellId, file: string): string {
  switch (shell) {
    case 'cmd':
      return `"${file}"`;
    case 'fish':
      return `'${file.replace(/[\\']/g, '\\$&')}'`;
    case 'pwsh':
    case 'powershell':
      // PowerShell also ends a string at a curly quote.
      return `'${file.replace(/['\u2018-\u201b]/g, '$&$&')}'`;
    default:
      return shellQuote(file);
  }
}
