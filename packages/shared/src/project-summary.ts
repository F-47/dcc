import { z } from "zod";
import { aiChoiceSchema } from "./ai/defaults.js";

const textSchema = z.string().min(1);

const architectureSchema = z.strictObject({
  parts: z.array(
    z.strictObject({
      name: textSchema,
      kind: z.enum(["app", "module", "storage", "external"]),
      group: z.string().nullable(),
      path: z.string().nullable(),
      role: z.string(),
    }),
  ),
  links: z.array(z.strictObject({ from: textSchema, to: textSchema, label: z.string() })),
});

const dataModelSchema = z.strictObject({
  entities: z.array(
    z.strictObject({
      name: textSchema,
      fields: z.array(
        z.strictObject({ name: textSchema, type: textSchema, keys: z.array(z.enum(["PK", "FK", "UK"])) }),
      ),
    }),
  ),
  relations: z.array(
    z.strictObject({
      from: textSchema,
      to: textSchema,
      type: z.enum(["one-to-one", "one-to-many", "many-to-many"]),
      label: z.string(),
    }),
  ),
});

const flowSchema = z.strictObject({
  name: textSchema,
  description: z.string(),
  steps: z.array(z.strictObject({ from: textSchema, to: textSchema, message: textSchema, isReply: z.boolean() })),
});

const securityPointsSchema = z.array(z.strictObject({ name: textSchema, description: z.string() }));

const securitySchema = z.strictObject({
  access: z.string(),
  mechanisms: securityPointsSchema,
  trustBoundaries: securityPointsSchema,
  limitations: securityPointsSchema,
});

export const projectSummarySchema = z.strictObject({
  overview: textSchema,
  stack: z.array(z.strictObject({ name: textSchema, use: z.string() })),
  run: z.array(z.strictObject({ command: textSchema, description: z.string() })),
  architecture: architectureSchema,
  dataModel: dataModelSchema,
  flows: z.array(flowSchema),
  security: securitySchema,
});

export const savedSummarySchema = projectSummarySchema.extend({ writtenBy: aiChoiceSchema });

export type TArchitecture = z.infer<typeof architectureSchema>;
export type TFlow = z.infer<typeof flowSchema>;
export type TDataModel = z.infer<typeof dataModelSchema>;
export type TProjectSummary = z.infer<typeof projectSummarySchema>;
export type TSavedSummary = z.infer<typeof savedSummarySchema>;

export type TSummaryInProgress = { projectId: number; projectName: string };

export type TProjectSummaryState = {
  summary: TSavedSummary | null;
  generatedAt: string | null;
  isGenerating: boolean;
  error: string | null;
};
