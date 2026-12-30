import { describe, expect, it } from "vitest";
import { DEV_SERVER_COMMAND_MAX, type TWorkflow } from "@deveye/shared";
import {
  CUSTOM_COMMAND,
  EMPTY_ROW,
  NO_PROJECT,
  scriptTarget,
  toFormValues,
  workflowFormSchema,
  type TWorkflowRowValues,
} from "./workflow-form-schema";

function parseRow(row: Partial<TWorkflowRowValues>) {
  return workflowFormSchema.safeParse({ name: "Start all", mode: "SEQUENTIAL", steps: [{ ...EMPTY_ROW, ...row }] });
}

function firstIssue(row: Partial<TWorkflowRowValues>) {
  const result = parseRow(row);
  if (result.success) throw new Error("Expected the row to be invalid");

  const [issue] = result.error.issues;

  return { path: issue.path.join("."), message: issue.message };
}

describe("workflowFormSchema rows", () => {
  it("asks for a project first", () => {
    expect(firstIssue({})).toEqual({ path: "steps.0.projectId", message: "Pick a project, or (no project)" });
  });

  it("asks for a script once a project is picked", () => {
    expect(firstIssue({ projectId: "3" })).toEqual({ path: "steps.0.target", message: "Pick a script" });
  });

  it("asks for a command on a custom row", () => {
    expect(firstIssue({ projectId: NO_PROJECT, command: "   " })).toEqual({
      path: "steps.0.command",
      message: "Enter a command",
    });
  });

  it("rejects a command on several lines", () => {
    expect(firstIssue({ projectId: "3", target: CUSTOM_COMMAND, command: "a\nb" }).message).toBe(
      "Enter the command on one line",
    );
  });

  it("rejects a command that is too long", () => {
    const command = "x".repeat(DEV_SERVER_COMMAND_MAX + 1);

    expect(firstIssue({ projectId: NO_PROJECT, command }).path).toBe("steps.0.command");
  });
});

describe("workflowFormSchema payload", () => {
  it("trims the name", () => {
    const result = workflowFormSchema.parse({
      name: "  Start all  ",
      mode: "PARALLEL",
      steps: [{ ...EMPTY_ROW, projectId: NO_PROJECT, command: "pnpm dev" }],
    });

    expect(result.name).toBe("Start all");
  });

  it("builds a step without a project", () => {
    const result = parseRow({ projectId: NO_PROJECT, command: " pnpm dev ", cwd: "  " });

    expect(result.data?.steps).toEqual([{ projectId: null, cwd: null, command: "pnpm dev", runIn: "BACKGROUND" }]);
  });

  it("builds a custom command step in a project", () => {
    const result = parseRow({ projectId: "3", target: CUSTOM_COMMAND, command: "make", runIn: "TERMINAL" });

    expect(result.data?.steps).toEqual([{ projectId: 3, workspacePath: ".", command: "make", runIn: "TERMINAL" }]);
  });

  it("builds a script step", () => {
    const result = parseRow({ projectId: "3", target: scriptTarget("apps/web", "dev") });

    expect(result.data?.steps).toEqual([{ projectId: 3, workspacePath: "apps/web", script: "dev" }]);
  });

  it("needs at least one row", () => {
    const result = workflowFormSchema.safeParse({ name: "Empty", mode: "SEQUENTIAL", steps: [] });

    expect(result.error?.issues[0].message).toBe("Add at least one row");
  });
});

describe("toFormValues", () => {
  it("starts a new workflow with one empty row", () => {
    expect(toFormValues()).toEqual({ name: "", mode: "SEQUENTIAL", steps: [EMPTY_ROW] });
  });

  it("round-trips a saved workflow through the schema", () => {
    const workflow = {
      name: "Start all",
      mode: "PARALLEL",
      steps: [
        { projectId: 3, workspacePath: "apps/web", script: "dev", command: null, cwd: null, runIn: "BACKGROUND" },
        { projectId: 3, workspacePath: ".", script: null, command: "make", cwd: null, runIn: "TERMINAL" },
        { projectId: null, workspacePath: null, script: null, command: "docker up", cwd: "/srv", runIn: "WINDOW" },
      ],
    } as unknown as TWorkflow;

    expect(workflowFormSchema.parse(toFormValues(workflow)).steps).toEqual([
      { projectId: 3, workspacePath: "apps/web", script: "dev" },
      { projectId: 3, workspacePath: ".", command: "make", runIn: "TERMINAL" },
      { projectId: null, cwd: "/srv", command: "docker up", runIn: "WINDOW" },
    ]);
  });
});
