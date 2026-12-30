import { ConflictException } from '@nestjs/common';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { nullIfMissing } from '../common/file-checks.js';
import type { TShellTarget } from './alias-shells.js';

export async function hasProfileLine({
  profile,
  script,
}: TShellTarget): Promise<boolean> {
  return !profile || hasLine(await readProfile(profile), script);
}

// Only ever adds to the end, so whatever the profile holds stays as it is.
export async function addProfileLine({
  id,
  profile,
  script,
}: TShellTarget): Promise<void> {
  if (!profile) return;

  const text = await readProfile(profile);
  if (hasLine(text, script)) return;

  const path = `"$HOME/.deveye/aliases/${basename(script)}"`;
  const line =
    id === 'pwsh' || id === 'powershell'
      ? `if (Test-Path ${path}) { . ${path} } # Aliases from DevEye`
      : `if [ -f ${path} ]; then . ${path}; fi # Aliases from DevEye`;

  if (/^(\xff\xfe|\xfe\xff)/.test(text)) {
    throw new ConflictException(
      `${profile} is saved as UTF-16, which DevEye can't add to. Save it as UTF-8, or add this line yourself: ${line}`,
    );
  }

  await mkdir(dirname(profile), { recursive: true });
  const separator = text && !text.endsWith('\n') ? '\n' : '';
  await appendFile(profile, `${separator}${line}\n`);
}

function hasLine(text: string, script: string): boolean {
  return text
    .split(/\r?\n/)
    .some(
      (line) =>
        !line.trimStart().startsWith('#') &&
        line.includes(`.deveye/aliases/${basename(script)}`),
    );
}

// Latin-1 keeps every byte, whatever encoding the profile really has.
async function readProfile(profile: string): Promise<string> {
  return (await readFile(profile, 'latin1').catch(nullIfMissing)) ?? '';
}
