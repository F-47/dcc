import { homedir } from 'node:os';
import { join } from 'node:path';
import { DATA_FOLDER } from '../common/data-folder.js';

export const OLD_DATA_FOLDER = join(homedir(), '.dcc');
export const OLD_KEY_FOLDER = join(homedir(), '.ssh', 'dcc');
// Stays until every step is done, so a move that was interrupted goes on at the next start.
export const MOVING_FILE = join(DATA_FOLDER, 'moving-from-dcc');

const RENAMES: [RegExp, string][] = [
  [/(\.ssh[\\/]+)dcc(?=[\\/])/g, '$1deveye'],
  [/\.dcc(?=[\\/]+(?:aliases|dcc-alert-hook|pty-host-))/g, '.deveye'],
  [/dcc-alert-hook/g, 'deveye-alert-hook'],
  [/# (Moved to|Aliases from|Written by) DCC\b/g, '# $1 DevEye'],
  [
    /(Copied by) dcc (from .*, then update this copy from) dcc\./g,
    '$1 DevEye $2 DevEye.',
  ],
];

export function withNewNames(text: string): string {
  return RENAMES.reduce(
    (renamed, [pattern, replacement]) => renamed.replace(pattern, replacement),
    text,
  );
}
