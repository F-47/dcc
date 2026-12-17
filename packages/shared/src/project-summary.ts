import { z } from "zod";
import { aiChoiceSchema } from "./ai/defaults.js";

const textSchema = z.string().min(1);

const startHereSchema = z.array(z.strictObject({ path: textSchema, reason: z.string() }));

const setupSchema = z.strictObject({
  tools: z.array(z.strictObject({ name: textSchema, version: z.string().nullable(), use: z.string() })),
  variables: z.array(z.strictObject({ name: textSchema, use: z.string(), isRequired: z.boolean() })),
  services: z.array(z.strictObject({ name: textSchema, port: z.number().int().nullable(), use: z.string() })),
});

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

const basicsSchema = z.strictObject({
  overview: textSchema,
  stack: z.array(z.strictObject({ name: textSchema, use: z.string() })),
  run: z.array(z.strictObject({ command: textSchema, description: z.string() })),
});

const sectionsSchema = z.strictObject({
  startHere: startHereSchema,
  setup: setupSchema,
  architecture: architectureSchema,
  dataModel: dataModelSchema,
  flows: z.array(flowSchema),
  security: securitySchema,
});

// The overview, stack and run commands are always written. These can be left out.
export const SUMMARY_SECTIONS = sectionsSchema.keyof().options;

export const writeSummarySchema = aiChoiceSchema.extend({ sections: z.array(sectionsSchema.keyof()) });

// What the AI has to return: everything it was asked for, and nothing else.
export function toSummarySchema(sections: TSummarySection[]): z.ZodType<TProjectSummary> {
  const shape = Object.fromEntries(
    SUMMARY_SECTIONS.filter((section) => sections.includes(section)).map((section) => [
      section,
      sectionsSchema.shape[section],
    ]),
  );

  return basicsSchema.extend(shape) as unknown as z.ZodType<TProjectSummary>;
}

export const projectSummarySchema = basicsSchema.extend(sectionsSchema.partial().shape);

// "input" leaves out what was read from or written to the cache.
const summaryUsageSchema = z.strictObject({
  tokens: z.strictObject({ input: z.number(), output: z.number(), cacheRead: z.number(), cacheWrite: z.number() }),
  costUsd: z.number().nullable(),
});

// Summaries written before usage was saved don't have it. Null means the tool didn't report it.
export const savedSummarySchema = projectSummarySchema.extend({
  writtenBy: aiChoiceSchema,
  usage: summaryUsageSchema.nullish(),
});

export type TSummarySection = keyof typeof sectionsSchema.shape;
export type TWriteSummary = z.infer<typeof writeSummarySchema>;
export type TSetup = z.infer<typeof setupSchema>;
export type TStartHere = z.infer<typeof startHereSchema>;
export type TSecurity = z.infer<typeof securitySchema>;

export type TArchitecture = z.infer<typeof architectureSchema>;
export type TFlow = z.infer<typeof flowSchema>;
export type TDataModel = z.infer<typeof dataModelSchema>;
export type TProjectSummary = z.infer<typeof projectSummarySchema>;
export type TSummaryUsage = z.infer<typeof summaryUsageSchema>;
export type TSavedSummary = z.infer<typeof savedSummarySchema>;

export type TSummaryInProgress = { projectId: number; projectName: string };

export type TProjectSummaryState = {
  summary: TSavedSummary | null;
  generatedAt: string | null;
  isGenerating: boolean;
  error: string | null;
};
