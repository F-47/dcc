import { z } from "zod";
import { DEV_SERVER_COMMAND_MAX } from "./dev-servers.js";
import type { TTerminalSession } from "./terminals.js";

export const UI_COMMANDS_MAX = 12;

export const UI_COMMAND_ICONS = [
  "play",
  "rocket",
  "hammer",
  "flask",
  "bug",
  "database",
  "package",
  "refresh",
  "terminal",
  "upload",
  "download",
  "globe",
  "cloud",
  "server",
  "wrench",
  "zap",
  "trash",
  "book",
] as const;

export type TUiCommandIcon = (typeof UI_COMMAND_ICONS)[number];

// Hidden characters could make a command look different from the one that runs.
const VISIBLE_LINE = /^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]*$/u;
const VISIBLE_LINE_MESSAGE = "Use one line without hidden characters";

export const uiCommandIdSchema = z
  .string()
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and dashes, like run-tests");

const uiCommandSchema = z.strictObject({
  id: uiCommandIdSchema,
  label: z.string().trim().min(1).max(24).regex(VISIBLE_LINE, VISIBLE_LINE_MESSAGE),
  icon: z.enum(UI_COMMAND_ICONS).optional(),
  run: z.string().trim().min(1).max(DEV_SERVER_COMMAND_MAX).regex(VISIBLE_LINE, VISIBLE_LINE_MESSAGE),
  folder: z
    .string()
    .trim()
    .max(500)
    .regex(VISIBLE_LINE, VISIBLE_LINE_MESSAGE)
    .regex(/^(~$|~[\\/]|[a-z]:[\\/]|\/(?!\/))/i, "Use ~ or a full path, like ~/tools")
    .optional(),
});

export type TUiCommand = z.infer<typeof uiCommandSchema>;

export const uiCommandsSchema = z
  .array(uiCommandSchema)
  .max(UI_COMMANDS_MAX)
  .refine((commands) => new Set(commands.map(({ id }) => id)).size === commands.length, "Give each command its own id");

const shownUiCommandSchema = uiCommandSchema.pick({ label: true, run: true, folder: true });

export type TShownUiCommand = z.infer<typeof shownUiCommandSchema>;

export const runUiCommandSchema = shownUiCommandSchema.extend({
  projectId: z.int().positive().nullable(),
  approve: z.array(shownUiCommandSchema).max(UI_COMMANDS_MAX).default([]),
});

export type TRunUiCommand = z.infer<typeof runUiCommandSchema>;

export type TRunUiCommandReply =
  { status: "needs-approval"; commands: TUiCommand[] } | { status: "started"; session: TTerminalSession };
