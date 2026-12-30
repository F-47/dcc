import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TSubagent } from "@deveye/shared";
import { useGetSubagents } from "@/services/ai/ai";
import { useToolSubagentNames } from "./use-tool-subagents";

vi.mock("@/services/ai/ai", () => ({ useGetSubagents: vi.fn() }));

const agent = (name: string, tools: TSubagent["tools"]) => ({ name, tools }) as TSubagent;

const globalSubagents = [agent("reviewer", ["claude-code", "codex"]), agent("planner", ["claude-code"])];
const projectSubagents = [agent("deployer", ["claude-code"]), agent("reviewer", ["claude-code"])];

beforeEach(() => {
  vi.mocked(useGetSubagents).mockImplementation(
    (projectId) => ({ data: projectId ? projectSubagents : globalSubagents, isPending: false }) as never,
  );
});

describe("useToolSubagentNames", () => {
  it("lists global and project agents of the tool once each, sorted", () => {
    const { result } = renderHook(() => useToolSubagentNames("claude-code", "4"));

    expect(result.current.names).toEqual(["deployer", "planner", "reviewer"]);
  });

  it("leaves out agents of other tools", () => {
    const { result } = renderHook(() => useToolSubagentNames("codex", "4"));

    expect(result.current.names).toEqual(["reviewer"]);
  });

  it("uses only global agents outside a project", () => {
    const { result } = renderHook(() => useToolSubagentNames("claude-code"));

    expect(result.current.names).toEqual(["planner", "reviewer"]);
  });

  it("is empty before a tool is picked", () => {
    const { result } = renderHook(() => useToolSubagentNames(null, "4"));

    expect(result.current.names).toEqual([]);
  });
});
