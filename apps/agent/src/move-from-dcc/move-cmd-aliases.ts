import { join } from 'node:path';
import { ALIASES_FOLDER } from '../aliases/alias-shells.js';
import { changePath } from '../aliases/cmd-aliases.js';
import { pathExists } from '../common/file-checks.js';
import { OLD_DATA_FOLDER } from './old-names.js';

// Windows finds the aliases of cmd through the user's PATH.
export async function moveCmdAliases(): Promise<void> {
  const folder = join(ALIASES_FOLDER, 'bin');
  if (process.platform !== 'win32' || !(await pathExists(folder))) return;

  const oldFolder = join(OLD_DATA_FOLDER, 'aliases', 'bin');
  await changePath(oldFolder, false);
  await changePath(folder, true);
  process.env.PATH = process.env.PATH?.replaceAll(oldFolder, folder);
}
