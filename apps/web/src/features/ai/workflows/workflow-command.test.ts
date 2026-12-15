import { describe, expect, it } from "vitest";
import { workflowCommand } from "./workflow-command";

describe("workflowCommand", () => {
  it("uses $ for Codex", () => {
    expect(workflowCommand("codex", "ship")).toBe("$ship");
  });

  it("uses / for the other tools", () => {
    expect(workflowCommand("claude-code", "ship")).toBe("/ship");
  });
});
