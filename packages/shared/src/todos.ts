import { z } from "zod";
import { aiChoiceSchema } from "./ai/defaults.js";
import { textField } from "./fields.js";

export const createTodoPayloadSchema = z.strictObject({
  title: textField("TODO title", 200),
  description: z
    .union([z.literal(""), textField("Description", 1000)])
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
  dueDate: z
    .union([z.literal(""), z.iso.date(), z.iso.datetime()])
    .transform((value) => {
      if (value === undefined || value === null) return value;
      if (value === "") return null;
      return value.length === 10 ? `${value}T23:59:59.000Z` : value;
    })
    .nullable()
    .optional(),
});

export const updateTodoPayloadSchema = z.strictObject(createTodoPayloadSchema.shape).partial();

export const setTodoCompletionSchema = z.object({
  isCompleted: z.boolean(),
});

export const removeTodoQuerySchema = z.strictObject({
  closeIssue: z.stringbool().default(false),
});

export const giveTodosToAiSchema = aiChoiceSchema.extend({
  todoIds: z.array(z.int().positive()).min(1, "Pick at least one todo").max(100, "Pick at most 100 todos"),
});

export type TGiveTodosToAi = z.infer<typeof giveTodosToAiSchema>;

export type TRemoveTodoQuery = z.infer<typeof removeTodoQuerySchema>;

export type TSetTodoCompletionPayload = z.infer<typeof setTodoCompletionSchema>;

export type TTodo = z.infer<typeof createTodoPayloadSchema>;

export type TGetTodo = TTodo & {
  id: number;
  projectId: number;
  isCompleted: boolean;
  completedAt: string | null;
  issueUrl: string | null;
  issueSyncPending: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type TIssueTarget = { repository: string; reason: null } | { repository: null; reason: string };

export type TIssueSyncResult = {
  added: number;
  updated: number;
};

export type TSavedTodo = TGetTodo & { issueWarning: string | null };

export type TCreateTodoPayload = z.infer<typeof createTodoPayloadSchema>;
export type TUpdateTodoPayload = z.infer<typeof updateTodoPayloadSchema>;
