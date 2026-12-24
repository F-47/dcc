import { z } from "zod";
import { DEV_SERVER_COMMAND_MAX, SCRIPT_NAME_PATTERN } from "./dev-servers.js";
import { textField } from "./fields.js";

export const WORKFLOW_MODES = ["SEQUENTIAL", "PARALLEL"] as const;
export const WORKFLOW_NAME_MAX = 60;
export const WORKFLOW_STEPS_MAX = 20;
export const WORKFLOW_STEP_TIMEOUT_MS = 60_000;

export type TWorkflowMode = (typeof WORKFLOW_MODES)[number];

export const WORKFLOW_RUN_IN = ["BACKGROUND", "TERMINAL", "WINDOW"] as const;

export type TWorkflowRunIn = (typeof WORKFLOW_RUN_IN)[number];

const commandField = z
  .string()
  .trim()
  .min(1, "Enter a command")
  .max(DEV_SERVER_COMMAND_MAX, `Keep the command under ${DEV_SERVER_COMMAND_MAX} characters`)
  .regex(/^[^\r\n]*$/, "Enter the command on one line");

const runInField = z.enum(WORKFLOW_RUN_IN).default("BACKGROUND");

const projectScriptStepSchema = z.strictObject({
  projectId: z.int().positive(),
  workspacePath: z.string().min(1, "Select a workspace"),
  script: z
    .string()
    .min(1, "Select a script")
    .regex(SCRIPT_NAME_PATTERN, "Script names may only contain letters, digits and . _ : @ / -"),
});

const projectCommandStepSchema = z.strictObject({
  projectId: z.int().positive(),
  workspacePath: z.string().min(1, "Select a workspace"),
  command: commandField,
  runIn: runInField,
});

const folderCommandStepSchema = z.strictObject({
  projectId: z.null(),
  cwd: z.string().trim().min(1).max(4096).nullable(),
  command: commandField,
  runIn: runInField,
});

export const workflowStepPayloadSchema = z.union([
  projectScriptStepSchema,
  projectCommandStepSchema,
  folderCommandStepSchema,
]);

export const workflowPayloadSchema = z.strictObject({
  name: textField("Name", WORKFLOW_NAME_MAX, 1).trim(),
  mode: z.enum(WORKFLOW_MODES),
  steps: z
    .array(workflowStepPayloadSchema)
    .min(1, "Add at least one row")
    .max(WORKFLOW_STEPS_MAX, `A workflow can have up to ${WORKFLOW_STEPS_MAX} rows`),
});

export type TWorkflowStepPayload = z.infer<typeof workflowStepPayloadSchema>;
export type TWorkflowPayload = z.infer<typeof workflowPayloadSchema>;

export type TWorkflowStep = {
  id: number;
  projectId: number | null;
  projectName: string | null;
  workspacePath: string | null;
  script: string | null;
  command: string | null;
  cwd: string | null;
  runIn: TWorkflowRunIn;
};

export type TWorkflowRunStatus = "RUNNING" | "DONE" | "FAILED" | "STOPPED";

export type TWorkflowStepRunStatus =
  "PENDING" | "STARTING" | "READY" | "REUSED" | "OPENED" | "FAILED" | "SKIPPED" | "STOPPED";

export type TWorkflowStepRun = {
  stepId: number;
  status: TWorkflowStepRunStatus;
  serverId: string | null;
  error: string | null;
};

export type TWorkflowRun = {
  status: TWorkflowRunStatus;
  startedAt: string;
  finishedAt: string | null;
  steps: TWorkflowStepRun[];
};

export type TWorkflow = {
  id: number;
  name: string;
  mode: TWorkflowMode;
  steps: TWorkflowStep[];
  run: TWorkflowRun | null;
  createdAt: string;
  updatedAt: string;
};
