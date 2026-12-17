import { z } from "zod";
import { subagentModelSchema } from "./subagents.js";
import { aiToolIdSchema } from "./tools.js";

export const AI_TASKS = ["general", "summary", "todos", "tests"] as const;

export const aiTaskSchema = z.enum(AI_TASKS);

export const aiChoiceSchema = z.strictObject({
  tool: aiToolIdSchema,
  model: subagentModelSchema.nullable(),
});

export type TAiTask = z.infer<typeof aiTaskSchema>;
export type TAiChoice = z.infer<typeof aiChoiceSchema>;
export type TAiDefaults = Record<TAiTask, TAiChoice | null>;
