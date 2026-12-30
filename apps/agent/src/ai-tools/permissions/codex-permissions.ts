import type {
  TAiPermissions,
  TPermissionScope,
  TPermissionSetting,
} from '@deveye/shared';
import { join } from 'node:path';
import { parse as parseToml } from 'smol-toml';
import {
  isRecord,
  readConfigFile,
  recordEntries,
  textOf,
  textsOf,
  unreadablePaths,
  type TConfigFile,
  type TRecord,
} from '../config-files/config-file.js';
import { codexHome } from '../history/codex/skill-uses.js';
import { isSameFolder } from '../history/session-folder.js';
import { readCodexRules, type TCodexRule } from './codex-rules.js';
import { hooksFrom } from './settings-hooks.js';

type TCodexLayer = {
  scope: TPermissionScope;
  folder: string;
  config: TConfigFile;
  hooksJson: TConfigFile;
  rules: TCodexRule[];
  waitsForTrust: boolean;
};

type TSettingReader = {
  setting: string;
  read: (config: TRecord) => string | null;
};

function workspaceWrite(config: TRecord): TRecord {
  const table = config.sandbox_workspace_write;
  return isRecord(table) ? table : {};
}

const SETTINGS: TSettingReader[] = [
  {
    setting: 'approval_policy',
    read: (config) =>
      isRecord(config.approval_policy)
        ? 'granular'
        : textOf(config.approval_policy),
  },
  { setting: 'sandbox_mode', read: (config) => textOf(config.sandbox_mode) },
  {
    setting: 'default_permissions',
    read: (config) => textOf(config.default_permissions),
  },
  {
    setting: 'network_access',
    read: (config) => {
      const value = workspaceWrite(config).network_access;
      return typeof value === 'boolean' ? String(value) : null;
    },
  },
  {
    setting: 'writable_roots',
    read: (config) =>
      textsOf(workspaceWrite(config).writable_roots).join(', ') || null,
  },
];

function systemFolder(): string {
  return process.platform === 'win32'
    ? join(process.env.ProgramData ?? 'C:\\ProgramData', 'OpenAI', 'Codex')
    : '/etc/codex';
}

function isTrustedProject(userConfig: TConfigFile, projectPath: string) {
  const entry = recordEntries(userConfig.data?.projects).find(([path]) =>
    isSameFolder(path, projectPath),
  );
  return entry?.[1].trust_level === 'trusted';
}

async function readLayer(
  scope: TPermissionScope,
  folder: string,
): Promise<Omit<TCodexLayer, 'waitsForTrust'>> {
  const [config, hooksJson, rules] = await Promise.all([
    readConfigFile(join(folder, 'config.toml'), parseToml),
    readConfigFile(join(folder, 'hooks.json'), JSON.parse),
    readCodexRules(join(folder, 'rules')),
  ]);
  return { scope, folder, config, hooksJson, rules };
}

// Each setting comes from the highest loaded layer; an untrusted project's value is shown too, as waiting.
function settingsOf(layers: TCodexLayer[]): TPermissionSetting[] {
  return SETTINGS.flatMap(({ setting, read }) => {
    const found = layers.flatMap((layer) => {
      const value = layer.config.data ? read(layer.config.data) : null;
      return value ? [{ layer, value }] : [];
    });
    const winner = found.find(({ layer }) => !layer.waitsForTrust);
    const waiting = found.filter(({ layer }) => layer.waitsForTrust);

    return [...waiting, ...(winner ? [winner] : [])].map(
      ({ layer, value }) => ({
        tool: 'codex',
        scope: layer.scope,
        configPath: join(layer.folder, 'config.toml'),
        waitsForTrust: layer.waitsForTrust,
        setting,
        value,
      }),
    );
  });
}

function hooksOf(layer: TCodexLayer) {
  const origin = {
    tool: 'codex',
    scope: layer.scope,
    waitsForTrust: layer.waitsForTrust,
  } as const;

  return [
    ...hooksFrom(layer.hooksJson.data?.hooks, {
      ...origin,
      configPath: join(layer.folder, 'hooks.json'),
    }),
    ...hooksFrom(layer.config.data?.hooks, {
      ...origin,
      configPath: join(layer.folder, 'config.toml'),
    }),
  ];
}

export async function readCodexPermissions(
  projectPath: string,
): Promise<TAiPermissions> {
  const [project, user, system] = await Promise.all([
    readLayer('project', join(projectPath, '.codex')),
    readLayer('user', codexHome()),
    readLayer('system', systemFolder()),
  ]);
  const projectWaits = !isTrustedProject(user.config, projectPath);
  const layers: TCodexLayer[] = [
    { ...project, waitsForTrust: projectWaits },
    { ...user, waitsForTrust: false },
    { ...system, waitsForTrust: false },
  ];

  return {
    settings: settingsOf(layers),
    rules: layers.flatMap((layer) =>
      layer.rules.map(({ path, effect, rule }) => ({
        tool: 'codex',
        scope: layer.scope,
        configPath: path,
        waitsForTrust: layer.waitsForTrust,
        effect,
        rule,
      })),
    ),
    hooks: layers.flatMap(hooksOf),
    unreadableFiles: unreadablePaths(
      layers.flatMap((layer) => [
        { path: join(layer.folder, 'config.toml'), file: layer.config },
        { path: join(layer.folder, 'hooks.json'), file: layer.hooksJson },
      ]),
    ),
  };
}
