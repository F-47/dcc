import { z } from "zod";
import type { TSkillScope } from "./skills.js";
import { aiToolIdSchema, type TAiToolId } from "./tools.js";

export type TSubagentModelOption = {
  value: string;
  label: string;
  efforts?: string[];
};

export type TSubagentModels = Record<TAiToolId, TSubagentModelOption[]>;

export const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"];

export const FIXED_SUBAGENT_MODELS: Partial<TSubagentModels> = {
  "claude-code": [
    { value: "fable", label: "Fable", efforts: CLAUDE_EFFORTS },
    { value: "opus", label: "Opus", efforts: CLAUDE_EFFORTS },
    { value: "sonnet", label: "Sonnet", efforts: CLAUDE_EFFORTS },
    { value: "haiku", label: "Haiku", efforts: CLAUDE_EFFORTS },
  ],
  antigravity: [
    { value: "pro", label: "Pro" },
    { value: "flash", label: "Flash" },
    { value: "flash_lite", label: "Flash Lite" },
  ],
};

export const subagentModelSchema = z.string().regex(/^[A-Za-z0-9][\w.:/#@-]{0,127}$/, "Invalid model name");

const subagentEffortSchema = z.string().regex(/^[a-z]{1,20}$/, "Invalid effort level");

const subagentToolOptions = {
  tool: aiToolIdSchema,
  model: subagentModelSchema.nullable(),
  effort: subagentEffortSchema.nullable(),
};

function refineEffort({ tool, effort }: { tool: TAiToolId; effort: string | null }, ctx: z.RefinementCtx) {
  if (!effort) return;
  if (tool === "antigravity") {
    ctx.addIssue({ code: "custom", path: ["effort"], message: "Antigravity has no effort setting for subagents" });
  }
  if (tool === "claude-code" && !CLAUDE_EFFORTS.includes(effort)) {
    ctx.addIssue({ code: "custom", path: ["effort"], message: "Pick one of the listed levels" });
  }
}

function refineToolOptions(
  agent: { tool: TAiToolId; model: string | null; effort: string | null },
  ctx: z.RefinementCtx,
) {
  refineEffort(agent, ctx);
  if (agent.tool === "opencode" && agent.effort && !agent.model) {
    ctx.addIssue({ code: "custom", path: ["effort"], message: "OpenCode needs a model to set the effort" });
  }

  const fixed = FIXED_SUBAGENT_MODELS[agent.tool];
  if (agent.model && fixed && !fixed.some((option) => option.value === agent.model)) {
    ctx.addIssue({ code: "custom", path: ["model"], message: "Pick one of the listed models" });
  }
}

export const subagentCreateSchema = z
  .object({
    ...subagentToolOptions,
    name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, "Use lowercase letters, digits and dashes"),
    description: z.string().trim().min(1, "Describe when to use it").max(1024),
    instructions: z.string().trim().min(1, "Write its instructions").max(100_000),
  })
  .superRefine(refineToolOptions);

export const subagentCopySchema = z.object(subagentToolOptions).superRefine(refineToolOptions);

export const subagentEffortChangeSchema = z
  .object({ tool: aiToolIdSchema, effort: subagentEffortSchema.nullable() })
  .superRefine(refineEffort);

export type TSubagentEffortChange = z.infer<typeof subagentEffortChangeSchema>;

// Only these tools have a setting for how many subagents run at once.
export const subagentLimitToolSchema = z.enum(["claude-code", "codex"]);

export type TSubagentLimitTool = z.infer<typeof subagentLimitToolSchema>;

export const subagentLimitSchema = z.object({ limit: z.number().int().min(1).max(256).nullable() });

export type TSubagentLimitChange = z.infer<typeof subagentLimitSchema>;

export type TSubagentLimit = {
  tool: TSubagentLimitTool;
  path: string;
  limit: number | null;
  unreadable: boolean;
};

export type TSubagentCopy = z.infer<typeof subagentCopySchema>;

export type TSubagentCreate = z.infer<typeof subagentCreateSchema>;

export type TSubagentFile = {
  tool: TAiToolId;
  path: string;
  model: string | null;
  effort: string | null;
};

export type TSubagent = {
  id: string;
  name: string;
  description: string | null;
  scope: TSkillScope;
  builtIn: boolean;
  tools: TAiToolId[];
  files: TSubagentFile[];
};

export type TSubagentDetail = TSubagent & {
  instructions: string;
};

export type TSubagentRemoveResult = {
  trashedTo: string[];
};
