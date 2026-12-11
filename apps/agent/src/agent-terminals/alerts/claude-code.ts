import { access, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { TAlertTool } from './alert-tools.js';
import {
  DCC_FOLDER,
  posixHookCommand,
  writeHookScripts,
  writeText,
} from './hook-files.js';

const ALERTS_OFF = join(DCC_FOLDER, 'claude-alerts-off');
const SETTINGS = join(DCC_FOLDER, 'claude-alert-hooks.json');

export const claudeCodeAlerts: TAlertTool = {
  isOn: () =>
    access(ALERTS_OFF).then(
      () => false,
      () => true,
    ),
  install: () => rm(ALERTS_OFF, { force: true }),
  remove: () => writeText(ALERTS_OFF, ''),
  launchArgs: async () => {
    if (!(await claudeCodeAlerts.isOn())) return [];
    await writeSettings();
    return ['--settings', SETTINGS];
  },
  matchesByFolder: false,
  setupNote: null,
  limitation: null,
};

async function writeSettings(): Promise<void> {
  const hook = (event: string) => [
    {
      type: 'command',
      command: posixHookCommand(event, 'claude-code'),
      async: true,
      timeout: 5,
    },
  ];

  await writeHookScripts();
  await writeText(
    SETTINGS,
    JSON.stringify({
      hooks: {
        Notification: [{ hooks: hook('Notification') }],
        PreToolUse: [{ matcher: 'AskUserQuestion', hooks: hook('PreToolUse') }],
        Stop: [{ hooks: hook('Stop') }],
        StopFailure: [{ hooks: hook('StopFailure') }],
      },
    }),
  );
}
