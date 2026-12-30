import type { TAiWorkflowTool } from "@deveye/shared";

export function workflowCommand(tool: TAiWorkflowTool, name: string) {
  return tool === "codex" ? `$${name}` : `/${name}`;
}
