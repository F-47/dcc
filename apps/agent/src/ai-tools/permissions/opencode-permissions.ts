import type {
  TAiPermissions,
  TPermissionEffect,
  TPermissionRule,
  TPermissionScope,
} from '@deveye/shared';
import { join } from 'node:path';
import {
  isRecord,
  parseStrictJsonc,
  readConfigFile,
  recordEntries,
  recordsOf,
  textOf,
  unreadablePaths,
  type TConfigFile,
  type TRecord,
} from '../config-files/config-file.js';
import { configHome } from '../config-files/config-home.js';

type TOpencodeFile = {
  scope: TPermissionScope;
  path: string;
  file: TConfigFile;
};

type TRuleDraft = Pick<TPermissionRule, 'effect' | 'rule'>;

const CONFIG_NAMES = ['opencode.json', 'opencode.jsonc'];

function systemFolder(): string {
  if (process.platform === 'win32') {
    return join(process.env.ProgramData ?? 'C:\\ProgramData', 'opencode');
  }
  if (process.platform === 'darwin') {
    return '/Library/Application Support/opencode';
  }
  return '/etc/opencode';
}

function byLoadOrder(projectPath: string) {
  const folders = [
    { scope: 'user', folder: join(configHome(), 'opencode') },
    { scope: 'project', folder: projectPath },
    { scope: 'project', folder: join(projectPath, '.opencode') },
    { scope: 'managed', folder: systemFolder() },
  ] satisfies { scope: TPermissionScope; folder: string }[];

  return folders.flatMap(({ scope, folder }) =>
    CONFIG_NAMES.map((name) => ({ scope, path: join(folder, name) })),
  );
}

function effectOf(value: unknown): TPermissionEffect | null {
  return value === 'allow' || value === 'ask' || value === 'deny'
    ? value
    : null;
}

function ruleText(action: string, resource: string): string {
  return resource === '*' ? action : `${action}(${resource})`;
}

function rulesFromList(list: unknown): TRuleDraft[] {
  return recordsOf(list).flatMap((entry) => {
    const action = textOf(entry.action);
    const effect = effectOf(entry.effect);
    if (!action || !effect) return [];

    return [{ effect, rule: ruleText(action, textOf(entry.resource) ?? '*') }];
  });
}

function rulesFromLegacyBlock(block: unknown): TRuleDraft[] {
  const everything = effectOf(block);
  if (everything) return [{ effect: everything, rule: '*' }];

  return Object.entries(isRecord(block) ? block : {}).flatMap(
    ([action, value]) => {
      const effect = effectOf(value);
      if (effect) return [{ effect, rule: action }];

      return Object.entries(isRecord(value) ? value : {}).flatMap(
        ([pattern, patternValue]) => {
          const patternEffect = effectOf(patternValue);
          return patternEffect
            ? [{ effect: patternEffect, rule: ruleText(action, pattern) }]
            : [];
        },
      );
    },
  );
}

function rulesFromToolSwitches(tools: unknown): TRuleDraft[] {
  return Object.entries(isRecord(tools) ? tools : {})
    .filter(([, enabled]) => enabled === false)
    .map(([tool]) => ({ effect: 'deny', rule: tool }));
}

function rulesOf(config: TRecord): TRuleDraft[] {
  return [
    ...rulesFromToolSwitches(config.tools),
    ...rulesFromLegacyBlock(config.permission),
    ...rulesFromList(config.permissions),
  ];
}

function agentRules(config: TRecord): [string, TRuleDraft[]][] {
  const legacy = recordEntries(config.agent).map(
    ([agent, entry]): [string, TRuleDraft[]] => [agent, rulesOf(entry)],
  );
  const current = recordEntries(config.agents).map(
    ([agent, entry]): [string, TRuleDraft[]] => [
      agent,
      rulesFromList(entry.permissions),
    ],
  );
  return [...legacy, ...current];
}

function toRule(source: TOpencodeFile, draft: TRuleDraft, agent?: string) {
  return {
    tool: 'opencode',
    scope: source.scope,
    configPath: source.path,
    waitsForTrust: false,
    ...draft,
    ...(agent && { agent }),
  } satisfies TPermissionRule;
}

// OpenCode checks rules in load order and the last match wins; agent rules come after every global rule.
export async function readOpencodePermissions(
  projectPath: string,
): Promise<TAiPermissions> {
  const files: TOpencodeFile[] = await Promise.all(
    byLoadOrder(projectPath).map(async ({ scope, path }) => ({
      scope,
      path,
      file: await readConfigFile(path, parseStrictJsonc),
    })),
  );
  const loaded = files.filter(({ file }) => file.data);

  return {
    settings: [],
    rules: [
      ...loaded.flatMap((source) =>
        rulesOf(source.file.data ?? {}).map((draft) => toRule(source, draft)),
      ),
      ...loaded.flatMap((source) =>
        agentRules(source.file.data ?? {}).flatMap(([agent, drafts]) =>
          drafts.map((draft) => toRule(source, draft, agent)),
        ),
      ),
    ],
    hooks: [],
    unreadableFiles: unreadablePaths(files),
  };
}
