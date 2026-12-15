import { z } from "zod";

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
