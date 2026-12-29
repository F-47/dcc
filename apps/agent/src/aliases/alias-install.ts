import type { TAlias, TAliasShell } from '@dcc/shared';
import { rm } from 'node:fs/promises';
import { pathExists } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';
import { addProfileLine, hasProfileLine } from './alias-profile.js';
import { toAliasScript } from './alias-scripts.js';
import type { TShellTarget } from './alias-shells.js';
import {
  isCmdCurrent,
  isCmdOn,
  turnOffCmd,
  turnOnCmd,
  writeCmdAliases,
} from './cmd-aliases.js';

export async function describeShell(
  target: TShellTarget,
  aliases: TAlias[],
): Promise<TAliasShell> {
  if (target.id === 'cmd') {
    const [isOn, isCurrent] = await Promise.all([
      isCmdOn(target.script),
      isCmdCurrent(target.script, aliases),
    ]);
    return { ...target, isOn, isCurrent };
  }

  const script = await readText(target.script);
  return {
    ...target,
    isOn: script !== null && (await hasProfileLine(target)),
    isCurrent: script === toAliasScript(target.id, aliases),
  };
}

export async function turnOnShell(
  target: TShellTarget,
  aliases: TAlias[],
): Promise<void> {
  if (target.id === 'cmd') return turnOnCmd(target.script, aliases);

  await addProfileLine(target);
  await writeText(target.script, toAliasScript(target.id, aliases));
}

export function turnOffShell({ id, script }: TShellTarget): Promise<void> {
  if (id === 'cmd') return turnOffCmd(script);

  // The profile line only loads a script that exists, so it can stay.
  return rm(script, { force: true });
}

export async function updateShell(
  { id, script }: TShellTarget,
  aliases: TAlias[],
): Promise<void> {
  if (id === 'cmd') return writeCmdAliases(script, aliases);

  if (await pathExists(script)) {
    await writeText(script, toAliasScript(id, aliases));
  }
}
