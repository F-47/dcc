import { z } from "zod";

const PORT_MESSAGE = "Enter a valid port between 1 and 65535";

export const SCRIPT_NAME_PATTERN = /^[\w.:@/][\w.:@/-]*$/;

export const startDevServerPayloadSchema = z.strictObject({
  workspacePath: z.string().min(1, "Select a workspace"),
  script: z
    .string()
    .min(1, "Select a script")
    .regex(SCRIPT_NAME_PATTERN, "Script names may only contain letters, digits and . _ : @ / -"),
  port: z.number(PORT_MESSAGE).int(PORT_MESSAGE).min(1, PORT_MESSAGE).max(65535, PORT_MESSAGE).optional(),
});

export const DEV_SERVER_COMMAND_MAX = 2000;

export const startDevServerCommandSchema = z.strictObject({
  workspacePath: startDevServerPayloadSchema.shape.workspacePath,
  command: z
    .string()
    .trim()
    .min(1, "Enter a command")
    .max(DEV_SERVER_COMMAND_MAX, `Keep the command under ${DEV_SERVER_COMMAND_MAX} characters`)
    .regex(/^[^\r\n]*$/, "Enter the command on one line"),
  port: startDevServerPayloadSchema.shape.port,
});

export const startDevServerRequestSchema = z.union([startDevServerPayloadSchema, startDevServerCommandSchema]);

export const startTestRunSchema = startDevServerPayloadSchema.omit({ port: true });

export const startDevServerFormSchema = startDevServerPayloadSchema.extend({
  port: z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : Number(value)))
    .pipe(startDevServerPayloadSchema.shape.port),
});

export type TStartDevServerPayload = z.infer<typeof startDevServerPayloadSchema>;
export type TStartDevServerCommand = z.infer<typeof startDevServerCommandSchema>;
export type TStartDevServerRequest = z.infer<typeof startDevServerRequestSchema>;
export type TStartTestRunPayload = z.infer<typeof startTestRunSchema>;
export type TStartDevServerFormValues = z.input<typeof startDevServerFormSchema>;

export type TDevServerStatus = "STARTING" | "RUNNING" | "STOPPING" | "STOPPED" | "CRASHED";

export type TDevServerKind = "SERVER" | "TEST";

export const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const;

export type TPackageManager = (typeof PACKAGE_MANAGERS)[number];

export function parsePackageManager(value?: string | null): TPackageManager | null {
  const name = value?.split("@")[0];

  return PACKAGE_MANAGERS.find((manager) => manager === name) ?? null;
}

export type TDevServerLog = {
  seq: number;
  stream: "stdout" | "stderr";
  text: string;
  timestamp: string;
};

export const AGENT_SOCKET_PATH = "/api/socket.io";

export const DEV_SERVER_LOG_LIMIT = 1_000;

export const DEV_SERVER_LOG_EVENTS = {
  subscribe: "dev-server-logs:subscribe",
  append: "dev-server-logs:append",
} as const;

export const subscribeDevServerLogsSchema = z.strictObject({
  serverId: z.uuid(),
});

export type TSubscribeDevServerLogsPayload = z.infer<typeof subscribeDevServerLogsSchema>;

export type TSubscribeDevServerLogsReply = { ok: true; logs: TDevServerLog[] } | { ok: false; message: string };

export type TDevServerLogsAppended = {
  serverId: string;
  logs: TDevServerLog[];
};

export type TDevServerWorkflow = {
  id: number;
  name: string;
};

export type TDevServer = {
  id: string;
  kind: TDevServerKind;
  projectId: number | null;
  projectName: string | null;
  workflow: TDevServerWorkflow | null;
  workspacePath: string;
  script: string | null;
  command: string | null;
  packageManager: TPackageManager | null;
  port: number | null;
  url: string | null;
  pid: number | null;
  status: TDevServerStatus;
  startedAt: string;
  stoppedAt: string | null;
  exitCode: number | null;
  error: string | null;
};

export function devServerLabel(server: Pick<TDevServer, "script" | "command">): string {
  return server.script ?? server.command ?? "";
}

export function devServerCommandLine(server: Pick<TDevServer, "script" | "command" | "packageManager">): string {
  return server.script ? `${server.packageManager} run ${server.script}` : (server.command ?? "");
}
