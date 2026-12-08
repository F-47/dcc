import { z } from "zod";
import { textField } from "./fields.js";

export const BOOKMARK_NOTE_MAX = 200;

const noteField = z
  .union([z.literal(""), textField("Note", BOOKMARK_NOTE_MAX, 1)])
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .optional();

const lineField = z.int().positive();

export const createBookmarkPayloadSchema = z
  .strictObject({
    path: z.string().min(1).max(4096),
    startLine: lineField.optional(),
    endLine: lineField.optional(),
    note: noteField,
  })
  .refine(({ startLine, endLine }) => (startLine === undefined) === (endLine === undefined), {
    message: "Give both startLine and endLine, or neither.",
  })
  .refine(({ startLine, endLine }) => startLine === undefined || endLine === undefined || endLine >= startLine, {
    message: "endLine cannot come before startLine.",
  });

export const updateBookmarkPayloadSchema = z.strictObject({ note: noteField });

export const recentBookmarksQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

export type TCreateBookmarkPayload = z.infer<typeof createBookmarkPayloadSchema>;
export type TUpdateBookmarkPayload = z.infer<typeof updateBookmarkPayloadSchema>;
export type TRecentBookmarksQuery = z.infer<typeof recentBookmarksQuerySchema>;

export type TBookmark = {
  id: number;
  projectId: number;
  projectName: string;
  path: string;
  startLine: number | null;
  endLine: number | null;
  note: string | null;
  createdAt: string;
  isMissing: boolean;
};

export type TRecentBookmarks = {
  items: TBookmark[];
  total: number;
};
