import { z } from "zod";
import { aiToolIdSchema, type TAiToolId } from "./ai-tools.js";

export const TERMINAL_INPUT_MAX = 2_000;

export const TERMINAL_EVENTS = {
  attach: "terminal:attach",
  input: "terminal:input",
  resize: "terminal:resize",
  output: "terminal:output",
  exit: "terminal:exit",
  sessions: "terminal:sessions",
} as const;

const terminalSizeSchema = {
  cols: z.int().min(10).max(500),
  rows: z.int().min(5).max(200),
};

export const terminalStartSchema = z.strictObject({
  tool: aiToolIdSchema,
  ...terminalSizeSchema,
});

export type TTerminalStart = z.infer<typeof terminalStartSchema>;

export const terminalAttachSchema = z.strictObject({ sessionId: z.uuid() });

export type TTerminalAttach = z.infer<typeof terminalAttachSchema>;

export const terminalInputSchema = z.strictObject({
  sessionId: z.uuid(),
  data: z.string().min(1).max(TERMINAL_INPUT_MAX),
});

export type TTerminalInput = z.infer<typeof terminalInputSchema>;

export const terminalResizeSchema = z.strictObject({
  sessionId: z.uuid(),
  ...terminalSizeSchema,
});

export type TTerminalResize = z.infer<typeof terminalResizeSchema>;

export type TTerminalSession = {
  id: string;
  projectId: number;
  projectName: string;
  tool: TAiToolId;
  startedAt: string;
  exitCode: number | null;
  isRunning: boolean;
  isBusy: boolean;
};

export type TTerminalAttachReply =
  { ok: true; session: TTerminalSession; output: string } | { ok: false; message: string };

export type TTerminalOutput = { sessionId: string; data: string };

export type TTerminalExit = { sessionId: string; exitCode: number };
