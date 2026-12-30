import type { TPermissionHook } from '@deveye/shared';
import {
  isRecord,
  recordsOf,
  textOf,
  textsOf,
  type TRecord,
} from '../config-files/config-file.js';
import { maskedCommand, maskedUrl } from '../config-files/masked-secrets.js';

export type THookOrigin = Pick<
  TPermissionHook,
  'tool' | 'scope' | 'configPath' | 'waitsForTrust'
>;

function commandOf(handler: TRecord): string | null {
  const windowsCommand =
    textOf(handler.commandWindows) ?? textOf(handler.command_windows);
  const isWindows = process.platform === 'win32';

  return (isWindows && windowsCommand) || textOf(handler.command);
}

function hookTarget(handler: TRecord): string {
  const command = commandOf(handler);
  if (command) {
    return maskedCommand([...command.split(' '), ...textsOf(handler.args)]);
  }

  const url = textOf(handler.url);
  if (url) return maskedUrl(url);

  const server = textOf(handler.server);
  if (server) return [server, textOf(handler.tool)].filter(Boolean).join(' › ');

  return textOf(handler.prompt) ?? '';
}

export function hooksFrom(
  hooks: unknown,
  origin: THookOrigin,
): TPermissionHook[] {
  return Object.entries(isRecord(hooks) ? hooks : {}).flatMap(
    ([event, groups]) =>
      recordsOf(groups).flatMap((group) =>
        recordsOf(group.hooks).map((handler) => ({
          ...origin,
          event,
          matcher: textOf(group.matcher) ?? '',
          type: textOf(handler.type) ?? 'command',
          target: hookTarget(handler),
        })),
      ),
  );
}
