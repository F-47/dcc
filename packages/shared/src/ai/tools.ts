import { z } from "zod";

export const AI_TOOL_IDS = ["claude-code", "opencode", "codex", "antigravity"] as const;

export type TAiToolId = (typeof AI_TOOL_IDS)[number];

export const aiToolIdSchema = z.enum(AI_TOOL_IDS);

export const AI_TOOL_NAMES: Record<TAiToolId, string> = {
  "claude-code": "Claude Code",
  opencode: "OpenCode",
  codex: "Codex",
  antigravity: "Antigravity",
};

export type TAiTool = {
  id: TAiToolId;
  name: string;
  command: string;
  installed: boolean;
  version: string | null;
  path: string | null;
  installCommand: string;
  uninstallCommand: string | null;
  docsUrl: string;
};
