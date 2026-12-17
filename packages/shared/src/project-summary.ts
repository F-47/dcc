import { z } from "zod";
import { aiChoiceSchema } from "./ai/defaults.js";

const textSchema = z.string().min(1);

export const projectSummarySchema = z.strictObject({
  overview: textSchema,
  stack: z.array(z.strictObject({ name: textSchema, use: z.string() })),
  run: z.array(z.strictObject({ command: textSchema, description: z.string() })),
});

export const savedSummarySchema = projectSummarySchema.extend({ writtenBy: aiChoiceSchema });

export type TProjectSummary = z.infer<typeof projectSummarySchema>;
export type TSavedSummary = z.infer<typeof savedSummarySchema>;

export type TSummaryInProgress = { projectId: number; projectName: string };

export type TProjectSummaryState = {
  summary: TSavedSummary | null;
  generatedAt: string | null;
  isGenerating: boolean;
  error: string | null;
};
