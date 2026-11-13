import { z } from "zod";

export const startServerSchema = z.strictObject({
  workspacePath: z.string().min(1, "Select a workspace"),
  script: z.string().min(1, "Select a script"),
  port: z
    .string()
    .refine(
      (value) => value === "" || (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 65535),
      "Enter a valid port between 1 and 65535",
    )
    .transform((value) => (value === "" ? undefined : Number(value))),
});

export type TStartDevServerPayload = z.infer<typeof startServerSchema>;
export type TStartDevServerFormValues = z.input<typeof startServerSchema>;

export type TDevServerStatus = "STARTING" | "RUNNING" | "STOPPING" | "STOPPED" | "CRASHED";

export type TPackageManager = "npm" | "pnpm" | "yarn" | "bun";

export type TDevServer = {
  id: string;
  projectId: number;
  projectName: string;
  workspacePath: string;
  script: string;
  packageManager: TPackageManager;
  port: number | null;
  pid: number | null;
  status: TDevServerStatus;
  startedAt: string;
  stoppedAt: string | null;
  error: string | null;
};
