import { z } from "zod";

export const AI_TOOL_IDS = ["claude-code", "opencode", "codex"] as const;

export type TAiToolId = (typeof AI_TOOL_IDS)[number];

export const aiToolIdSchema = z.enum(AI_TOOL_IDS);

export const AI_TOOL_NAMES: Record<TAiToolId, string> = {
  "claude-code": "Claude Code",
  opencode: "OpenCode",
  codex: "Codex",
};

export type TAiTool = {
  id: TAiToolId;
  name: string;
  command: string;
  installed: boolean;
  version: string | null;
  path: string | null;
  installCommand: string;
  docsUrl: string;
};

export type TSkillScope = "global" | "project";

export type TSkill = {
  id: string;
  name: string;
  description: string | null;
  scope: TSkillScope;
  path: string;
  locations: string[];
  tools: TAiToolId[];
  synced: boolean;
};

export type TSkillDetail = TSkill & {
  content: string;
};

export type TSkillLink = {
  skillId: string;
  skillName: string;
  tools: TAiToolId[];
  path: string;
};

export type TSkillSyncPlan = {
  links: TSkillLink[];
  conflicts: TSkillLink[];
};

export type TSkillRemoveResult = {
  trashedTo: string | null;
};

export type TProjectAi = {
  instructionFiles: string[];
  skills: TSkill[];
};

export type TSkillUsage = {
  total: number;
  lastUsedAt: string | null;
  byTool: Partial<Record<TAiToolId, number>>;
};

export type TSkillUsageReport = {
  skills: Record<string, TSkillUsage>;
  historySince: string | null;
  scannedAt: string;
};

export const skillUsageQuerySchema = z.object({
  fresh: z.stringbool().default(false),
});

export type TSkillUsageQuery = z.infer<typeof skillUsageQuerySchema>;

export function skillUsageName(name: string): string {
  return name.slice(name.lastIndexOf(":") + 1).toLowerCase();
}
