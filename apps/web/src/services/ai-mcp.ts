import { useQuery } from "@tanstack/react-query";
import type { TMcpServers } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

async function getMcpServers(projectId?: string) {
  const url = projectId ? `/projects/${projectId}/ai/mcp-servers` : "/ai/mcp-servers";
  const response = await api.get<TApiEnvelope<TMcpServers>>(url);
  return response.data.data;
}

export function useGetMcpServers(projectId?: string) {
  return useQuery({
    queryKey: projectId ? ["ai", "project", projectId, "mcp-servers"] : ["ai", "mcp-servers"],
    queryFn: () => getMcpServers(projectId),
    refetchOnWindowFocus: true,
  });
}
