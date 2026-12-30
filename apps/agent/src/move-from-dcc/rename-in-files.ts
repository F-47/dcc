import { readdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { candidatePaths } from '../ai-tools/memory/global-instructions.js';
import { ALIASES_FOLDER, findShellTargets } from '../aliases/alias-shells.js';
import { DATA_FOLDER } from '../common/data-folder.js';
import { nullIfMissing } from '../common/file-checks.js';
import { readText } from '../common/text-file.js';
import { devEyeKeyDirectory } from '../git-ssh-keys/keys/ssh-key.directory.js';
import { withNewNames } from './old-names.js';

const BACKUPS_FOLDER = join(ALIASES_FOLDER, 'backups');
const backupSchema = z.object({
  lines: z.array(z.object({ path: z.string() })),
});

export async function renameInFiles(): Promise<void> {
  const backups = (await namesIn(BACKUPS_FOLDER)).map((name) =>
    join(BACKUPS_FOLDER, name, 'backup.json'),
  );
  const profiles = await findProfiles(backups);
  const sshConfigs = (await namesIn(devEyeKeyDirectory()))
    .filter((name) => name.endsWith('.config'))
    .map((name) => join(devEyeKeyDirectory(), name));

  const files = new Set([
    ...profiles,
    ...backups,
    ...sshConfigs,
    join(ALIASES_FOLDER, 'aliases.json'),
    join(DATA_FOLDER, 'pty-host.json'),
    join(homedir(), '.codex', 'hooks.json'),
    join(homedir(), '.gemini', 'config', 'hooks.json'),
    ...candidatePaths('codex'),
    ...candidatePaths('opencode'),
    ...candidatePaths('antigravity'),
  ]);
  for (const file of files) await renameInFile(file);
}

async function findProfiles(backups: string[]): Promise<string[]> {
  const targets = await findShellTargets();
  const hidden = await Promise.all(
    backups.map(async (file) => {
      const text = await readText(file);
      return text === null ? [] : backupSchema.parse(JSON.parse(text)).lines;
    }),
  );

  return [
    ...targets.flatMap(({ profile }) => profile ?? []),
    ...hidden.flat().map(({ path }) => path),
  ];
}

// Latin-1 keeps every byte, whatever encoding the file really has.
async function renameInFile(file: string): Promise<void> {
  const text = await readFile(file, 'latin1').catch(nullIfMissing);
  if (text === null) return;

  const renamed = withNewNames(text);
  if (renamed !== text) await writeFile(file, renamed, 'latin1');
}

async function namesIn(folder: string): Promise<string[]> {
  return (await readdir(folder).catch(nullIfMissing)) ?? [];
}
