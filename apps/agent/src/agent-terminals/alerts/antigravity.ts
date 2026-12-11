import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import type { TAlertTool } from './alert-tools.js';
import {
  MARKER,
  parseJson,
  posixHookCommand,
  readText,
  windowsHookCommand,
  writeJson,
} from './hook-files.js';

const HOOKS_FILE = join(homedir(), '.gemini', 'config', 'hooks.json');
const hooksFileSchema = z.record(z.string(), z.unknown());

export const antigravityAlerts: TAlertTool = {
  isOn: async () => (await readText(HOOKS_FILE))?.includes(MARKER) ?? false,
  install,
  remove,
  launchArgs: () => Promise.resolve([]),
  matchesByFolder: true,
  setupNote: null,
  limitation: 'Antigravity can only say when it finishes.',
};

async function install(): Promise<void> {
  const config = parseJson(
    HOOKS_FILE,
    (await readText(HOOKS_FILE)) ?? '{}',
    hooksFileSchema,
  );
  const command =
    process.platform === 'win32'
      ? windowsHookCommand('Stop', 'antigravity')
      : posixHookCommand('Stop', 'antigravity');

  await writeJson(HOOKS_FILE, {
    ...config,
    [MARKER]: { Stop: [{ type: 'command', command, timeout: 5 }] },
  });
}

async function remove(): Promise<void> {
  const text = await readText(HOOKS_FILE);
  if (!text?.includes(MARKER)) return;

  const config = parseJson(HOOKS_FILE, text, hooksFileSchema);
  Reflect.deleteProperty(config, MARKER);
  await writeJson(HOOKS_FILE, config);
}
