import {
  AI_TOOL_IDS,
  type TAiToolId,
  type TAlertHooks,
  type TTerminalTool,
} from '@dcc/shared';
import { antigravityAlerts } from './antigravity.js';
import { claudeCodeAlerts } from './claude-code.js';
import { codexAlerts } from './codex.js';
import { writeHookScripts } from './hook-files.js';
import { opencodeAlerts } from './opencode.js';

export type TAlertTool = {
  isOn(): Promise<boolean>;
  install(): Promise<void>;
  remove(): Promise<void>;
  launchArgs(): Promise<string[]>;
  matchesByFolder: boolean;
  setupNote: string | null;
  limitation: string | null;
};

const ALERT_TOOLS: Record<TAiToolId, TAlertTool> = {
  'claude-code': claudeCodeAlerts,
  codex: codexAlerts,
  opencode: opencodeAlerts,
  antigravity: antigravityAlerts,
};

export async function readAlertHooks(): Promise<TAlertHooks> {
  const statuses = await Promise.all(
    AI_TOOL_IDS.map(async (id) => {
      const tool = ALERT_TOOLS[id];
      const status = {
        isOn: await tool.isOn(),
        setupNote: tool.setupNote,
        limitation: tool.limitation,
      };
      return [id, status] as const;
    }),
  );
  return Object.fromEntries(statuses) as TAlertHooks;
}

export async function installAlertHooks(
  tools: readonly TAiToolId[],
): Promise<TAlertHooks> {
  await writeHookScripts();
  for (const tool of tools) await ALERT_TOOLS[tool].install();
  return readAlertHooks();
}

export async function removeAlertHooks(tool: TAiToolId): Promise<TAlertHooks> {
  await ALERT_TOOLS[tool].remove();
  return readAlertHooks();
}

export async function refreshAlertHooks(): Promise<void> {
  const hooks = await readAlertHooks();
  await installAlertHooks(AI_TOOL_IDS.filter((id) => hooks[id].isOn));
}

export function alertLaunchArgs(tool: TTerminalTool): Promise<string[]> {
  return isAiTool(tool) ? ALERT_TOOLS[tool].launchArgs() : Promise.resolve([]);
}

export function canAlertByFolder(tool: string): boolean {
  return isAiTool(tool) && ALERT_TOOLS[tool].matchesByFolder;
}

function isAiTool(tool: string): tool is TAiToolId {
  return Object.hasOwn(ALERT_TOOLS, tool);
}
