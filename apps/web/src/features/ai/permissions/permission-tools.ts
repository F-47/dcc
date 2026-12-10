import type { TAiToolId } from "@dcc/shared";

export type TSettingRow = {
  setting: string;
  label: string;
  values?: Record<string, string>;
  unset?: string;
};

export type TPermissionTool = {
  tool: TAiToolId;
  settings: TSettingRow[];
  rulesNote: string;
  rulesInOrder: boolean;
  hasHooks: boolean;
  hooksNote?: string;
};

const CLAUDE_ASKS = "Asks before edits and commands";

export const PERMISSION_TOOLS: TPermissionTool[] = [
  {
    tool: "claude-code",
    settings: [
      {
        setting: "defaultMode",
        label: "Mode",
        values: {
          default: CLAUDE_ASKS,
          manual: CLAUDE_ASKS,
          acceptEdits: "Accepts file edits, asks before commands",
          plan: "Plan only: reads, never changes anything",
          auto: "Auto: a classifier decides what needs asking",
          dontAsk: "Denies anything not allowed below",
          bypassPermissions: "Skips every prompt",
        },
        unset: CLAUDE_ASKS,
      },
    ],
    rulesNote: "Rules from every file apply together. Blocked wins over Asks first, which wins over Allowed.",
    rulesInOrder: false,
    hasHooks: true,
  },
];
