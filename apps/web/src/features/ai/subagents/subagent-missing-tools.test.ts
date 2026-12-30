import { describe, expect, it } from "vitest";
import type { TSubagent } from "@deveye/shared";
import { missingToolsOf } from "./subagent-missing-tools";

const subagentFor = (tools: TSubagent["tools"]) => ({ tools }) as TSubagent;

describe("missingToolsOf", () => {
  it("lists the tools the agent is not set up in, in the usual order", () => {
    expect(missingToolsOf(subagentFor(["codex", "claude-code"]))).toEqual(["opencode", "antigravity"]);
  });

  it("is empty when the agent is everywhere", () => {
    expect(missingToolsOf(subagentFor(["claude-code", "opencode", "codex", "antigravity"]))).toEqual([]);
  });
});
