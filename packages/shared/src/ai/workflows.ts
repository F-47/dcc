import { z } from "zod";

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

export const aiWorkflowUpdateSchema = aiWorkflowCreateSchema.pick({ description: true, steps: true });

export type TAiWorkflowUpdate = z.infer<typeof aiWorkflowUpdateSchema>;

export type TAiWorkflow = TAiWorkflowCreate & {
  path: string;
};

export const aiWorkflowCopySchema = z.object({
  from: aiWorkflowToolSchema,
  tool: aiWorkflowToolSchema,
  agents: z.array(workflowAgentSchema).min(1).max(AI_WORKFLOW_MAX_STEPS),
});

export type TAiWorkflowCopy = z.infer<typeof aiWorkflowCopySchema>;
