import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryWrapper } from "@/query-test-wrapper";
import { useRefreshSkillUsage } from "./ai/ai";
import { useCopyInstructions } from "./ai/ai-memory";
import { api } from "./api/axios";
import { useOpenInEditor } from "./projects/editors";
import { useMarkProjectAsOpened } from "./projects/projects";
import { useRefreshStats } from "./stats";

const answer = { from: "agent" };
const envelope = (data: unknown) => ({ data: { data } }) as never;

beforeEach(() => {
  vi.restoreAllMocks();
});

async function runMutation<TVariables>(
  useHook: () => { mutateAsync: (variables: TVariables) => Promise<unknown> },
  variables: TVariables,
) {
  const { queryClient, wrapper } = createQueryWrapper();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const { result } = renderHook(useHook, { wrapper });

  await act(() => result.current.mutateAsync(variables));

  return { queryClient, invalidate };
}

describe("mutations that store the agent's answer", () => {
  it("opening a project stores it and refreshes the recent list", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue(envelope(answer));

    const { queryClient, invalidate } = await runMutation(() => useMarkProjectAsOpened("4"), undefined);

    expect(post).toHaveBeenCalledWith("/projects/4/open");
    expect(queryClient.getQueryData(["projects", "4"])).toEqual(answer);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["projects", "recent"] });
  });

  it("opening in an editor stores the editors and refreshes the recent list", async () => {
    vi.spyOn(api, "post").mockResolvedValue(envelope(answer));

    const { queryClient, invalidate } = await runMutation(() => useOpenInEditor("4"), { editor: "vscode" });

    expect(queryClient.getQueryData(["projects", "4", "editors"])).toEqual(answer);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["projects", "recent"] });
  });

  it("refreshing stats asks for fresh numbers and stores them", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue(envelope(answer));

    const { queryClient } = await runMutation(() => useRefreshStats(), undefined);

    expect(get).toHaveBeenCalledWith("/stats", { params: { fresh: true } });
    expect(queryClient.getQueryData(["stats"])).toEqual(answer);
  });

  it("refreshing skill usage stores it per project and reloads the skills", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue(envelope(answer));

    const { queryClient, invalidate } = await runMutation(() => useRefreshSkillUsage("4"), undefined);

    expect(get).toHaveBeenCalledWith("/projects/4/ai/usage", { params: { fresh: true } });
    expect(queryClient.getQueryData(["ai", "project", "4", "usage"])).toEqual(answer);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["ai", "skills"] });
  });

  it("refreshing global skill usage uses the global key", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue(envelope(answer));

    const { queryClient } = await runMutation(() => useRefreshSkillUsage(), undefined);

    expect(get).toHaveBeenCalledWith("/ai/skills/usage", { params: { fresh: true } });
    expect(queryClient.getQueryData(["ai", "usage"])).toEqual(answer);
  });

  it("copying instructions stores the new instructions", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue(envelope(answer));

    const { queryClient } = await runMutation(() => useCopyInstructions(), "codex");

    expect(post).toHaveBeenCalledWith("/ai/instructions/copies", { tool: "codex" });
    expect(queryClient.getQueryData(["ai", "instructions"])).toEqual(answer);
  });
});
