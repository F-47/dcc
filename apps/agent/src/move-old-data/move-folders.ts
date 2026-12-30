import { lstat, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { configHome } from '../ai-tools/config-files/config-home.js';
import { DATA_FOLDER } from '../common/data-folder.js';
import {
  errorCodeOf,
  nullIfMissing,
  pathExists,
} from '../common/file-checks.js';
import { devEyeKeyDirectory } from '../git-ssh-keys/keys/ssh-key.directory.js';
import { MOVING_FILE, OLD_DATA_FOLDER, OLD_KEY_FOLDER } from './old-names.js';
import { renameInFiles } from './rename-in-files.js';
import { moveCmdAliases } from './move-cmd-aliases.js';

const DATABASE = 'deveye.db';
const OLD_DATABASE = 'dcc.db';
const RENAME_TRIES = 10;

// DevEye had another name until 0.4.0. Runs before anything opens the old files.
export async function moveOldFolders(): Promise<void> {
  await setAsideFolderWithoutData();
  if (await canMove(OLD_DATA_FOLDER, DATA_FOLDER)) {
    await writeFile(join(OLD_DATA_FOLDER, 'moving-from-dcc'), '');
    await moveFolder(OLD_DATA_FOLDER, DATA_FOLDER);
  }
  if (!(await pathExists(MOVING_FILE))) return;

  if (await canMove(OLD_KEY_FOLDER, devEyeKeyDirectory())) {
    await moveFolder(OLD_KEY_FOLDER, devEyeKeyDirectory());
  }
  await renameDatabase();
  await moveToolFiles();
  await renameInFiles();
  await moveCmdAliases();
}

// Without this, a new folder that something else made would hide the user's data.
async function setAsideFolderWithoutData(): Promise<void> {
  const isHidingData =
    (await pathExists(join(OLD_DATA_FOLDER, OLD_DATABASE))) &&
    (await pathExists(DATA_FOLDER)) &&
    !(await pathExists(join(DATA_FOLDER, DATABASE))) &&
    !(await pathExists(MOVING_FILE));

  if (isHidingData) {
    await moveFolder(DATA_FOLDER, `${DATA_FOLDER}-unused-${Date.now()}`);
  }
}

async function canMove(from: string, to: string): Promise<boolean> {
  const old = await lstat(from).catch(nullIfMissing);

  return old !== null && old.isDirectory() && !(await pathExists(to));
}

// Windows refuses while a program that is just closing still holds a file in the folder.
async function moveFolder(from: string, to: string): Promise<void> {
  for (let tries = 1; ; tries += 1) {
    try {
      return await rename(from, to);
    } catch (error) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(String(errorCodeOf(error)))) {
        throw error;
      }
      if (tries === RENAME_TRIES) {
        throw new Error(
          `DevEye couldn't move your data from ${from} to ${to}, because another program still uses it. Your data is safe. Close other DevEye windows, terminals and editors like VS Code, then start DevEye again.`,
          { cause: error },
        );
      }
      await sleep(500);
    }
  }
}

// The database itself goes last, so it is never opened without the changes SQLite keeps next to it.
async function renameDatabase(): Promise<void> {
  const names = (await readdir(DATA_FOLDER))
    .filter((name) => name.startsWith(OLD_DATABASE))
    .sort((a, b) => b.length - a.length);

  for (const name of names) {
    await moveFile(
      join(DATA_FOLDER, name),
      join(DATA_FOLDER, `${DATABASE}${name.slice(OLD_DATABASE.length)}`),
    );
  }
}

async function moveToolFiles(): Promise<void> {
  const plugins = join(homedir(), '.config', 'opencode', 'plugins');
  const fish = join(configHome(), 'fish', 'conf.d');

  await moveFile(
    join(plugins, 'dcc-alerts.js'),
    join(plugins, 'deveye-alerts.js'),
  );
  await moveFile(
    join(fish, 'dcc-aliases.fish'),
    join(fish, 'deveye-aliases.fish'),
  );
  for (const extension of ['mjs', 'cmd', 'ps1']) {
    await rm(join(DATA_FOLDER, `dcc-alert-hook.${extension}`), { force: true });
  }
}

async function moveFile(from: string, to: string): Promise<void> {
  if ((await pathExists(dirname(from))) && !(await pathExists(to))) {
    await rename(from, to).catch(nullIfMissing);
  }
}
