import type { TAiWorkflowTool } from "@dcc/shared";

export function workflowCommand(tool: TAiWorkflowTool, name: string) {
  return tool === "codex" ? `$${name}` : `/${name}`;
}
