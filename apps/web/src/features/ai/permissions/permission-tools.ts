import type { TAiToolId } from "@deveye/shared";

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
  {
    tool: "codex",
    settings: [
      {
        setting: "approval_policy",
        label: "Approvals",
        values: {
          "on-request": "Asks when a command needs more access",
          never: "Never asks",
          untrusted: "Asks before most commands (retired)",
          "on-failure": "Asks after a sandboxed command fails (deprecated)",
          granular: "Granular: set per kind of request",
        },
        unset: "Not set: Codex suggests one on first run",
      },
      {
        setting: "sandbox_mode",
        label: "Sandbox",
        values: {
          "read-only": "Read only",
          "workspace-write": "Can write inside the project",
          "danger-full-access": "No sandbox",
        },
        unset: "Not set",
      },
      { setting: "default_permissions", label: "Permission profile" },
      { setting: "network_access", label: "Network in the sandbox", values: { true: "On", false: "Off" } },
      { setting: "writable_roots", label: "Extra writable folders" },
    ],
    rulesNote: "Command prefixes from .rules files. When several match a command, the strictest wins.",
    rulesInOrder: false,
    hasHooks: true,
    hooksNote: "Codex skips new or changed hooks until you trust them with /hooks.",
  },
  {
    tool: "opencode",
    settings: [],
    rulesNote:
      "Checked top to bottom, and the last rule that matches wins. Agent rules come last and only apply to that agent. With no rules, OpenCode allows everything except reading .env files.",
    rulesInOrder: true,
    hasHooks: false,
  },
];
