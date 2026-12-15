import { z } from "zod";
import type { TSkillScope } from "./skills.js";
import { aiToolIdSchema, type TAiToolId } from "./tools.js";

export type TAgentModelOption = {
  value: string;
  label: string;
};

export type TAgentModels = Record<TAiToolId, TAgentModelOption[]>;

export const FIXED_AGENT_MODELS: Partial<TAgentModels> = {
  "claude-code": [
    { value: "fable", label: "Fable" },
    { value: "opus", label: "Opus" },
    { value: "sonnet", label: "Sonnet" },
    { value: "haiku", label: "Haiku" },
  ],
  antigravity: [
    { value: "pro", label: "Pro" },
    { value: "flash", label: "Flash" },
    { value: "flash_lite", label: "Flash Lite" },
  ],
};

const agentModelSchema = z.string().regex(/^[A-Za-z0-9][\w.:/#@-]{0,127}$/, "Invalid model name");

const agentToolAndModel = {
  tool: aiToolIdSchema,
  model: agentModelSchema.nullable(),
};

function refineFixedModel(agent: { tool: TAiToolId; model: string | null }, ctx: z.RefinementCtx) {
  const fixed = FIXED_AGENT_MODELS[agent.tool];
  if (agent.model && fixed && !fixed.some((option) => option.value === agent.model)) {
    ctx.addIssue({ code: "custom", path: ["model"], message: "Pick one of the listed models" });
  }
}

export const subagentCreateSchema = z
  .object({
    ...agentToolAndModel,
    name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, "Use lowercase letters, digits and dashes"),
    description: z.string().trim().min(1, "Describe when to use it").max(1024),
    instructions: z.string().trim().min(1, "Write its instructions").max(100_000),
  })
  .superRefine(refineFixedModel);

export const subagentCopySchema = z.object(agentToolAndModel).superRefine(refineFixedModel);

export type TSubagentCopy = z.infer<typeof subagentCopySchema>;

export type TSubagentCreate = z.infer<typeof subagentCreateSchema>;

export type TSubagentFile = {
  tool: TAiToolId;
  path: string;
  model: string | null;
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
