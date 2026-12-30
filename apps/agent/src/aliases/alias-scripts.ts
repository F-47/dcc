import type { TAlias, TAliasShellId } from '@deveye/shared';
import { shellQuote } from '../common/run-tool.js';

// Windows PowerShell reads a file without a byte order mark as ANSI.
const BYTE_ORDER_MARK = '\uFEFF';

export function toAliasScript(
  shell: Exclude<TAliasShellId, 'cmd'>,
  aliases: TAlias[],
): string {
  const isPowerShell = shell === 'pwsh' || shell === 'powershell';
  const toLine = isPowerShell
    ? toPowerShell
    : shell === 'fish'
      ? toFish
      : toPosix;

  return [
    `${isPowerShell ? BYTE_ORDER_MARK : ''}# Written by DevEye. Change these on its Commands page.`,
    ...aliases.map(toLine),
    '',
  ].join('\n');
}

function toPosix({ name, command }: TAlias): string {
  return `alias ${name}=${shellQuote(command)}`;
}

function toFish({ name, command }: TAlias): string {
  return `alias ${name} '${command.replace(/[\\']/g, '\\$&')}'`;
}

// Set-Alias can't hold arguments, so each alias is a function. A built-in alias like gc would win over it.
function toPowerShell({ name, command }: TAlias): string {
  const [program] = command.split(' ', 1);
  // Without this, an alias like git="git --no-pager" would call itself forever.
  const body =
    program.toLowerCase() === name.toLowerCase()
      ? `& (Get-Command ${name} -CommandType Application, Cmdlet -TotalCount 1)${command.slice(program.length)}`
      : command;

  return [
    `try { Set-Item function:global:${name} ([scriptblock]::Create(${powerShellQuote(`${body} @args`)})) -ErrorAction Stop;`,
    `Remove-Item alias:${name} -Force -ErrorAction Ignore }`,
    `catch { Write-Warning "DevEye couldn't add the alias ${name}: $_" }`,
  ].join(' ');
}

// PowerShell also ends a string at a curly quote.
function powerShellQuote(text: string): string {
  return `'${text.replace(/['\u2018-\u201b]/g, '$&$&')}'`;
}
