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

export const skillSearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export type TSkillSearchQuery = z.infer<typeof skillSearchQuerySchema>;

export type TRegistrySource = {
  id: string;
  source: string;
  skillId: string;
  installs: number;
  url: string;
};

export type TRegistrySkill = {
  name: string;
  sources: TRegistrySource[];
};

export const skillSourceSchema = z
  .string()
  .regex(/^[A-Za-z0-9][\w.-]*(\/[\w.-]+)*$/, "Invalid skill source")
  .refine((source) => !source.split("/").some((part) => /^\.+$/.test(part)), "Invalid skill source");

export const registryRepoQuerySchema = z.object({ repo: skillSourceSchema });

export type TRegistryRepoQuery = z.infer<typeof registryRepoQuerySchema>;

export type TRegistryRepo = {
  repo: string;
  skills: string[] | null;
};

export const skillInstallSchema = z.object({
  source: skillSourceSchema,
  skill: z.string().regex(/^[A-Za-z0-9][\w.:-]*$/, "Invalid skill name"),
});

export type TSkillInstall = z.infer<typeof skillInstallSchema>;

export type TSkillInstallResult = {
  name: string;
  path: string;
  securityWarning: string | null;
};

export function skillUsageName(name: string): string {
  return name.slice(name.lastIndexOf(":") + 1).toLowerCase();
}

export type TTokenBreakdown = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

export type TModelUsage = {
  model: string;
  tokens: number;
};

export type TAiPlan = {
  label: string;
  since: string | null;
};

export type TDailyTokens = {
  date: string;
  tokens: number;
};

export type TAiToolUsage = {
  tool: TAiToolId;
  readable: boolean;
  totalTokens: number;
  breakdown: TTokenBreakdown | null;
  costUsd: number | null;
  sessions: number;
  models: TModelUsage[];
  daily: TDailyTokens[];
  plan: TAiPlan | null;
  historySince: string | null;
};

export type TAiUsageReport = {
  days: number;
  since: string;
  tools: TAiToolUsage[];
  scannedAt: string;
};

export const AI_USAGE_DAYS = [1, 7, 30] as const;

export const aiUsageQuerySchema = z.object({
  days: z.coerce
    .number()
    .refine((days) => (AI_USAGE_DAYS as readonly number[]).includes(days), "Days must be 1, 7 or 30")
    .default(30),
  fresh: z.stringbool().default(false),
});

export type TAiUsageQuery = z.infer<typeof aiUsageQuerySchema>;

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

export const MEMORY_INDEX_MAX_LINES = 200;
export const MEMORY_INDEX_MAX_BYTES = 25 * 1024;

export type TMemoryEntry = {
  fileName: string;
  name: string;
  description: string | null;
  type: string | null;
  body: string;
  content: string;
  inIndex: boolean;
};

export type TProjectMemory = {
  folder: string;
  entries: TMemoryEntry[];
  index: { lines: number; bytes: number; missingFiles: string[] } | null;
};

export const memoryFileNameSchema = z
  .string()
  .regex(/^[\w.-]+\.md$/, "Invalid memory file")
  .refine((name) => name !== "MEMORY.md", "The index can't be edited here");

export const memoryUpdateSchema = z.object({
  content: z.string().max(100_000),
});

export type TMemoryUpdate = z.infer<typeof memoryUpdateSchema>;

export type TInstructionsStatus = "own" | "copy" | "outdated-copy" | "claude-fallback" | "missing" | "source";

export type TToolInstructions = {
  tool: TAiToolId;
  path: string;
  status: TInstructionsStatus;
};

export type TGlobalInstructions = {
  claudePath: string;
  hasClaudeRules: boolean;
  tools: TToolInstructions[];
};

export const instructionsCopySchema = z.object({ tool: aiToolIdSchema });

export type TInstructionsCopy = z.infer<typeof instructionsCopySchema>;

export const AI_WORKFLOW_MAX_STEPS = 10;

export const AI_WORKFLOW_TOOLS = ["claude-code", "opencode", "codex"] as const;

export const aiWorkflowToolSchema = z.enum(AI_WORKFLOW_TOOLS);

export type TAiWorkflowTool = z.infer<typeof aiWorkflowToolSchema>;

const workflowAgentSchema = z.string().regex(/^[A-Za-z0-9][\w-]{0,63}$/, "Pick a subagent");

export const aiWorkflowStepSchema = z.object({
  agent: workflowAgentSchema,
  task: z.string().trim().min(1, "Say what this step does").max(2000),
});

export type TAiWorkflowStep = z.infer<typeof aiWorkflowStepSchema>;

export const aiWorkflowCreateSchema = z.object({
  tool: aiWorkflowToolSchema,
  name: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{0,63}$/, "Use lowercase letters, digits and dashes"),
  description: z.string().trim().min(1, "Say when to use it").max(500),
  steps: z.array(aiWorkflowStepSchema).min(1, "Add at least one step").max(AI_WORKFLOW_MAX_STEPS),
});

export type TAiWorkflowCreate = z.infer<typeof aiWorkflowCreateSchema>;

export type TAiWorkflow = TAiWorkflowCreate & {
  path: string;
};

export const aiWorkflowCopySchema = z.object({
  from: aiWorkflowToolSchema,
  tool: aiWorkflowToolSchema,
  agents: z.array(workflowAgentSchema).min(1).max(AI_WORKFLOW_MAX_STEPS),
});

export type TAiWorkflowCopy = z.infer<typeof aiWorkflowCopySchema>;

export type TMcpScope = "user" | "project" | "local" | "account";

export type TMcpTransport = "stdio" | "http" | "sse" | "ws";

export type TMcpServer = {
  name: string;
  tool: TAiToolId;
  scope: TMcpScope;
  transport: TMcpTransport;
  target: string;
  envNames: string[];
  headerNames: string[];
  enabled: boolean;
  configPath: string;
};

export type TMcpServers = {
  servers: TMcpServer[];
  unreadableFiles: string[];
};

export type TPermissionScope = "managed" | "user" | "project" | "local" | "system";

export type TPermissionEffect = "allow" | "ask" | "deny";

type TPermissionSource = {
  tool: TAiToolId;
  scope: TPermissionScope;
  configPath: string;
  waitsForTrust: boolean;
};

export type TPermissionSetting = TPermissionSource & {
  setting: string;
  value: string;
};

export type TPermissionRule = TPermissionSource & {
  effect: TPermissionEffect;
  rule: string;
  agent?: string;
};

export type TPermissionHook = TPermissionSource & {
  event: string;
  matcher: string;
  type: string;
  target: string;
};

export type TAiPermissions = {
  settings: TPermissionSetting[];
  rules: TPermissionRule[];
  hooks: TPermissionHook[];
  unreadableFiles: string[];
};
