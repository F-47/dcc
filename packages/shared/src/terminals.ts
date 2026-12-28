import { z } from "zod";
import { AI_TOOL_IDS, AI_TOOL_NAMES, aiToolIdSchema, type TAiToolId } from "./ai/tools.js";

export const SHELL_IDS = ["powershell", "cmd", "bash", "zsh", "fish"] as const;

export type TShellId = (typeof SHELL_IDS)[number];

export const STARTABLE_TOOL_IDS = [...AI_TOOL_IDS, ...SHELL_IDS] as const;

export type TStartableTool = (typeof STARTABLE_TOOL_IDS)[number];

export type TTerminalTool = TStartableTool | "ssh";

export const TERMINAL_TOOL_NAMES: Record<TTerminalTool, string> = {
  ...AI_TOOL_NAMES,
  powershell: "PowerShell",
  cmd: "Command Prompt",
  bash: "Bash",
  zsh: "Zsh",
  fish: "Fish",
  ssh: "SSH",
};

export function isShell(tool: TTerminalTool): tool is TShellId {
  return (SHELL_IDS as readonly string[]).includes(tool);
}

export const TERMINAL_INPUT_MAX = 2_000;

export const TERMINAL_EVENTS = {
  attach: "terminal:attach",
  input: "terminal:input",
  resize: "terminal:resize",
  output: "terminal:output",
  exit: "terminal:exit",
  sessions: "terminal:sessions",
  alert: "terminal:alert",
  alertCleared: "terminal:alert-cleared",
} as const;

const terminalSizeSchema = {
  cols: z.int().min(10).max(500),
  rows: z.int().min(5).max(200),
};

export const terminalStartSchema = z.strictObject({
  tool: z.enum(STARTABLE_TOOL_IDS),
  cols: terminalSizeSchema.cols.default(120),
  rows: terminalSizeSchema.rows.default(30),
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
  projectId: number | null;
  projectName: string | null;
  serverId?: number;
  serverName?: string;
  folderName?: string;
  tool: TTerminalTool;
  cwd: string;
  startedAt: string;
  exitCode: number | null;
  isRunning: boolean;
  isBusy: boolean;
};

export type TTerminalAttachReply =
  { ok: true; session: TTerminalSession; output: string } | { ok: false; message: string };

export type TTerminalOutput = { sessionId: string; data: string };

export type TTerminalExit = { sessionId: string; exitCode: number };

export type TTerminalAlertKind = "waiting" | "done" | "failed";

export type TTerminalAlert = { sessionId: string; kind: TTerminalAlertKind; message: string | null };

export type TTerminalAlertCleared = { sessionId: string };

export const alertHooksInstallSchema = z.strictObject({
  tools: z.array(aiToolIdSchema).min(1),
});

export type TAlertHooksInstall = z.infer<typeof alertHooksInstallSchema>;

export type TAlertHookStatus = { isOn: boolean; setupNote: string | null; limitation: string | null };

export type TAlertHooks = Record<TAiToolId, TAlertHookStatus>;
