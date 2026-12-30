import type { TAiToolId } from "@deveye/shared";
import { useGetSubagents } from "@/services/ai/ai";

export function useToolSubagentNames(tool: TAiToolId | null, projectId?: string) {
  const globalQuery = useGetSubagents();
  const projectQuery = useGetSubagents(projectId);
  const agents = [...(globalQuery.data ?? []), ...(projectId ? (projectQuery.data ?? []) : [])];
  const names = agents.filter((agent) => tool && agent.tools.includes(tool)).map((agent) => agent.name);

  return { names: [...new Set(names)].sort((a, b) => a.localeCompare(b)), isPending: globalQuery.isPending };
}
