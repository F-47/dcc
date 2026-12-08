import { z } from "zod";
import {
  DEV_SERVER_COMMAND_MAX,
  WORKFLOW_MODES,
  WORKFLOW_NAME_MAX,
  WORKFLOW_STEPS_MAX,
  type TWorkflow,
  type TWorkflowPayload,
  type TWorkflowStepPayload,
} from "@dcc/shared";

export const NO_PROJECT = "none";
export const CUSTOM_COMMAND = "custom";

export function scriptTarget(workspacePath: string, script: string) {
  return JSON.stringify([workspacePath, script]);
}

function parseScriptTarget(target: string): [string, string] {
  return JSON.parse(target) as [string, string];
}

const rowSchema = z
  .object({
    projectId: z.string(),
    target: z.string(),
    command: z.string(),
    cwd: z.string(),
    openInTerminal: z.boolean(),
  })
  .superRefine((row, ctx) => {
    if (row.projectId === "") {
      ctx.addIssue({ code: "custom", path: ["projectId"], message: "Pick a project, or (no project)" });
      return;
    }

    if (row.projectId !== NO_PROJECT && row.target === "") {
      ctx.addIssue({ code: "custom", path: ["target"], message: "Pick a script" });
      return;
    }

    if (!isCustomRow(row)) return;

    const command = row.command.trim();

    if (command === "") ctx.addIssue({ code: "custom", path: ["command"], message: "Enter a command" });
    else if (/[\r\n]/.test(command))
      ctx.addIssue({ code: "custom", path: ["command"], message: "Enter the command on one line" });
    else if (command.length > DEV_SERVER_COMMAND_MAX)
      ctx.addIssue({
        code: "custom",
        path: ["command"],
        message: `Keep the command under ${DEV_SERVER_COMMAND_MAX} characters`,
      });
  });

export type TWorkflowRowValues = z.input<typeof rowSchema>;

export function isCustomRow(row: Pick<TWorkflowRowValues, "projectId" | "target">) {
  return row.projectId === NO_PROJECT || row.target === CUSTOM_COMMAND;
}

function toStepPayload(row: TWorkflowRowValues): TWorkflowStepPayload {
  const command = row.command.trim();

  if (row.projectId === NO_PROJECT) {
    return { projectId: null, cwd: row.cwd.trim() || null, command, openInTerminal: row.openInTerminal };
  }

  const projectId = Number(row.projectId);

  if (row.target === CUSTOM_COMMAND) {
    return { projectId, workspacePath: ".", command, openInTerminal: row.openInTerminal };
  }

  const [workspacePath, script] = parseScriptTarget(row.target);

  return { projectId, workspacePath, script };
}

export const workflowFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(WORKFLOW_NAME_MAX, `Name cannot exceed ${WORKFLOW_NAME_MAX} characters`),
    mode: z.enum(WORKFLOW_MODES),
    steps: z
      .array(rowSchema)
      .min(1, "Add at least one row")
      .max(WORKFLOW_STEPS_MAX, `A workflow can have up to ${WORKFLOW_STEPS_MAX} rows`),
  })
  .transform((values): TWorkflowPayload => ({
    name: values.name,
    mode: values.mode,
    steps: values.steps.map(toStepPayload),
  }));

export type TWorkflowFormValues = z.input<typeof workflowFormSchema>;

export const EMPTY_ROW: TWorkflowRowValues = {
  projectId: "",
  target: "",
  command: "",
  cwd: "",
  openInTerminal: false,
};

export function toFormValues(workflow?: TWorkflow): TWorkflowFormValues {
  if (!workflow) return { name: "", mode: "SEQUENTIAL", steps: [EMPTY_ROW] };

  return {
    name: workflow.name,
    mode: workflow.mode,
    steps: workflow.steps.map((step) => ({
      projectId: step.projectId === null ? NO_PROJECT : String(step.projectId),
      target:
        step.projectId === null
          ? ""
          : step.script
            ? scriptTarget(step.workspacePath ?? ".", step.script)
            : CUSTOM_COMMAND,
      command: step.command ?? "",
      cwd: step.cwd ?? "",
      openInTerminal: step.openInTerminal,
    })),
  };
}
