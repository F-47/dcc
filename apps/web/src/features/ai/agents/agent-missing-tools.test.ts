import { describe, expect, it } from "vitest";
import type { TSubagent } from "@dcc/shared";
import { missingToolsOf } from "./agent-missing-tools";

const agentFor = (tools: TSubagent["tools"]) => ({ tools }) as TSubagent;

describe("missingToolsOf", () => {
  it("lists the tools the agent is not set up in, in the usual order", () => {
    expect(missingToolsOf(agentFor(["codex", "claude-code"]))).toEqual(["opencode", "antigravity"]);
  });

  it("is empty when the agent is everywhere", () => {
    expect(missingToolsOf(agentFor(["claude-code", "opencode", "codex", "antigravity"]))).toEqual([]);
  });
});
