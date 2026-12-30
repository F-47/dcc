import type { TAlias } from '@deveye/shared';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { nullIfMissing } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';
import { readText, writeText } from '../common/text-file.js';

// setx cuts PATH at 1024 characters, and .NET's own setter would expand the variables in it.
const CHANGE_PATH = `
$ErrorActionPreference = 'Stop'
$key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
$kind = if ($key.GetValueNames() -contains 'Path') { $key.GetValueKind('Path') } else { 'ExpandString' }
$old = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
$folders = @($old -split ';' | Where-Object { $_ -and $_.TrimEnd('\\') -ne $env:DEVEYE_ALIAS_FOLDER })
if ($env:DEVEYE_ALIAS_ADD) { $folders += $env:DEVEYE_ALIAS_FOLDER }
$new = $folders -join ';'
if ($new -ne $old.TrimEnd(';')) { $key.SetValue('Path', $new, $kind) }
[Environment]::SetEnvironmentVariable('DEVEYE_ALIAS_REFRESH', $null, 'User')
`;

export async function turnOnCmd(
  folder: string,
  aliases: TAlias[],
): Promise<void> {
  await mkdir(folder, { recursive: true });
  await writeCmdAliases(folder, aliases);
  await changePath(folder, true);
}

export async function turnOffCmd(folder: string): Promise<void> {
  await changePath(folder, false);
  await rm(folder, { recursive: true, force: true });
}

export async function isCmdOn(folder: string): Promise<boolean> {
  if ((await listFiles(folder)) === null) return false;

  const path = await runTool('reg', [
    'query',
    'HKCU\\Environment',
    '/v',
    'Path',
  ]).catch(() => '');
  return path.toLowerCase().includes('\\.deveye\\aliases\\bin');
}

export async function isCmdCurrent(
  folder: string,
  aliases: TAlias[],
): Promise<boolean> {
  const files = await listFiles(folder);
  if (files?.length !== aliases.length) return false;

  const texts = await Promise.all(
    aliases.map(({ name }) => readText(join(folder, `${name}.cmd`))),
  );
  return texts.every((text, index) => text === toCmdFile(aliases[index]));
}

export async function writeCmdAliases(
  folder: string,
  aliases: TAlias[],
): Promise<void> {
  const files = await listFiles(folder);
  if (files === null) return;

  const names = new Set(aliases.map(({ name }) => `${name}.cmd`.toLowerCase()));
  await Promise.all(
    files
      .filter((file) => !names.has(file.toLowerCase()))
      .map((file) => rm(join(folder, file), { force: true })),
  );
  await Promise.all(
    aliases.map((alias) =>
      writeText(join(folder, `${alias.name}.cmd`), toCmdFile(alias)),
    ),
  );
}

export function toCmdFile({ command }: TAlias): string {
  const operators = /"[^"]*"|&&|\|\||&/g;
  const isChained = (command.match(operators) ?? []).some(
    (part) => !part.startsWith('"'),
  );
  // A file that runs another .cmd, like npm, never comes back without "call", which reads % once more.
  const percent = isChained ? '%%%%' : '%%';
  const text = command.replace(/%(\w+)%|%/g, (match, name?: string) =>
    name && process.env[name] !== undefined
      ? match
      : match.replaceAll('%', () => percent),
  );
  const line = isChained
    ? `call ${text.replace(operators, (part) => (part.startsWith('"') ? part : `${part} call`))}`
    : text;

  return `@${line} %*\r\n`;
}

function listFiles(folder: string): Promise<string[] | null> {
  return readdir(folder).catch(nullIfMissing);
}

export async function changePath(
  folder: string,
  isAdded: boolean,
): Promise<void> {
  await runTool(
    'powershell',
    ['-NoProfile', '-NonInteractive', '-Command', CHANGE_PATH],
    {
      timeout: 20_000,
      env: {
        PSModulePath: undefined,
        DEVEYE_ALIAS_FOLDER: folder,
        DEVEYE_ALIAS_ADD: isAdded ? '1' : '',
      },
    },
  );
}
