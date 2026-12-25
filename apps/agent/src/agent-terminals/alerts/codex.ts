import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import type { TAlertTool } from './alert-tools.js';
import { readText } from '../../common/text-file.js';
import {
  MARKER,
  parseJson,
  posixHookCommand,
  windowsHookCommand,
  writeJson,
} from './hook-files.js';

const HOOKS_FILE = join(homedir(), '.codex', 'hooks.json');
const EVENTS = ['Stop', 'PermissionRequest'];

const hooksFileSchema = z.looseObject({
  hooks: z
    .record(
      z.string(),
      z.array(
        z.looseObject({
          hooks: z
            .array(z.looseObject({ command: z.string().optional() }))
            .optional(),
        }),
      ),
    )
    .optional(),
});

type THooksFile = z.infer<typeof hooksFileSchema>;
type THookGroup = NonNullable<THooksFile['hooks']>[string][number];

export const codexAlerts: TAlertTool = {
  isOn: async () => (await readText(HOOKS_FILE))?.includes(MARKER) ?? false,
  install,
  remove,
  // Codex otherwise runs hooks in a shared background server without this terminal's environment.
  launchArgs: async () => ((await codexAlerts.isOn()) ? ['--no-daemon'] : []),
  setupNote: 'Codex asks you to trust the new hook the next time it starts.',
  limitation: null,
};

async function install(): Promise<void> {
  const config = parseJson(
    HOOKS_FILE,
    (await readText(HOOKS_FILE)) ?? '{}',
    hooksFileSchema,
  );
  const hooks = withoutDccHooks(config.hooks);

  for (const event of EVENTS) {
    (hooks[event] ??= []).push({
      hooks: [
        {
          type: 'command',
          command: posixHookCommand(event),
          commandWindows: windowsHookCommand(event),
          timeout: 5,
        },
      ],
    });
  }

  await writeJson(HOOKS_FILE, { ...config, hooks });
}

async function remove(): Promise<void> {
  const text = await readText(HOOKS_FILE);
  if (!text?.includes(MARKER)) return;

  const config = parseJson(HOOKS_FILE, text, hooksFileSchema);
  await writeJson(HOOKS_FILE, {
    ...config,
    hooks: withoutDccHooks(config.hooks),
  });
}

function withoutDccHooks(
  hooks: THooksFile['hooks'] = {},
): Record<string, THookGroup[]> {
  return Object.fromEntries(
    Object.entries(hooks)
      .map(([event, groups]) => [event, withoutDccGroups(groups)] as const)
      .filter(([, groups]) => groups.length > 0),
  );
}

function withoutDccGroups(groups: THookGroup[]): THookGroup[] {
  return groups
    .map((group) => ({
      ...group,
      hooks: group.hooks?.filter((hook) => !hook.command?.includes(MARKER)),
    }))
    .filter((group) => group.hooks?.length !== 0);
}
