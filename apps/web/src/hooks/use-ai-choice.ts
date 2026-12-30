import type { TAiChoice, TAiTask } from "@deveye/shared";
import { useGetAiTools } from "@/services/ai/ai";
import { useGetAiDefaults } from "@/services/ai/ai-defaults";

export function useAiChoice(task: TAiTask) {
  const toolsQuery = useGetAiTools();
  const defaultsQuery = useGetAiDefaults();
  const installedTools = toolsQuery.data?.filter((tool) => tool.installed).map(({ id }) => id) ?? [];
  const firstInstalled: TAiChoice | null = installedTools[0] ? { tool: installedTools[0], model: null } : null;

  const choice =
    [defaultsQuery.data?.[task], defaultsQuery.data?.general].find(
      (candidate) => candidate && installedTools.includes(candidate.tool),
    ) ?? firstInstalled;

  return { installedTools, choice, isLoaded: toolsQuery.isSuccess && !defaultsQuery.isPending };
}
