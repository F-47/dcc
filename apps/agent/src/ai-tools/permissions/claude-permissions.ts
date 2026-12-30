import type {
  TAiPermissions,
  TPermissionEffect,
  TPermissionRule,
  TPermissionScope,
  TPermissionSetting,
} from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { claudeProjectEntry } from '../config-files/claude-json.js';
import {
  isRecord,
  readConfigFile,
  textOf,
  textsOf,
  unreadablePaths,
  type TConfigFile,
} from '../config-files/config-file.js';
import { hooksFrom } from './settings-hooks.js';

type TSettingsFile = {
  scope: TPermissionScope;
  path: string;
  file: TConfigFile;
};

const EFFECTS: TPermissionEffect[] = ['deny', 'ask', 'allow'];

const USER_ONLY_MODES = ['auto', 'bypassPermissions'];

function managedSettingsPath(): string {
  if (process.platform === 'win32') {
    const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files';
    return join(programFiles, 'ClaudeCode', 'managed-settings.json');
  }
  if (process.platform === 'darwin') {
    return '/Library/Application Support/ClaudeCode/managed-settings.json';
  }
  return '/etc/claude-code/managed-settings.json';
}

function byPrecedence(projectPath: string) {
  return [
    { scope: 'managed', path: managedSettingsPath() },
    {
      scope: 'local',
      path: join(projectPath, '.claude', 'settings.local.json'),
    },
    { scope: 'project', path: join(projectPath, '.claude', 'settings.json') },
    { scope: 'user', path: join(homedir(), '.claude', 'settings.json') },
  ] satisfies { scope: TPermissionScope; path: string }[];
}

function permissionsOf({ file }: TSettingsFile) {
  const permissions = file.data?.permissions;
  return isRecord(permissions) ? permissions : {};
}

function canSetMode(scope: TPermissionScope, mode: string): boolean {
  const isRepoFile = scope === 'project' || scope === 'local';
  return !(isRepoFile && USER_ONLY_MODES.includes(mode));
}

function defaultMode(files: TSettingsFile[]): TPermissionSetting[] {
  for (const source of files) {
    const mode = textOf(permissionsOf(source).defaultMode);

    if (mode && canSetMode(source.scope, mode)) {
      return [
        {
          tool: 'claude-code',
          scope: source.scope,
          configPath: source.path,
          setting: 'defaultMode',
          value: mode,
          waitsForTrust: false,
        },
      ];
    }
  }
  return [];
}

// Allow rules in the shared project file only apply once Claude Code's folder trust prompt is accepted.
function rulesOf(source: TSettingsFile, isTrusted: boolean): TPermissionRule[] {
  const permissions = permissionsOf(source);

  return EFFECTS.flatMap((effect) =>
    textsOf(permissions[effect]).map((rule) => ({
      tool: 'claude-code',
      scope: source.scope,
      configPath: source.path,
      effect,
      rule,
      waitsForTrust:
        effect === 'allow' && source.scope === 'project' && !isTrusted,
    })),
  );
}

export async function readClaudePermissions(
  projectPath: string,
): Promise<TAiPermissions> {
  const claudeJson = await readConfigFile(
    join(homedir(), '.claude.json'),
    JSON.parse,
  );
  const isTrusted =
    claudeProjectEntry(claudeJson.data, projectPath).hasTrustDialogAccepted ===
    true;
  const files = await Promise.all(
    byPrecedence(projectPath).map(async ({ scope, path }) => ({
      scope,
      path,
      file: await readConfigFile(path, JSON.parse),
    })),
  );

  return {
    settings: defaultMode(files),
    rules: files.flatMap((source) => rulesOf(source, isTrusted)),
    hooks: files.flatMap((source) =>
      hooksFrom(source.file.data?.hooks, {
        tool: 'claude-code',
        scope: source.scope,
        configPath: source.path,
        waitsForTrust: false,
      }),
    ),
    unreadableFiles: unreadablePaths(files),
  };
}
