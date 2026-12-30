import { useQuery } from "@tanstack/react-query";
import type { TMcpServers } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const mcpKeys = {
  servers: (projectId?: string) =>
    projectId ? (["ai", "project", projectId, "mcp-servers"] as const) : (["ai", "mcp-servers"] as const),
};

async function getMcpServers(projectId?: string) {
  const url = projectId ? `/projects/${projectId}/ai/mcp-servers` : "/ai/mcp-servers";
  const response = await api.get<TApiEnvelope<TMcpServers>>(url);
  return response.data.data;
}

export function useGetMcpServers(projectId?: string) {
  return useQuery({
    queryKey: mcpKeys.servers(projectId),
    queryFn: () => getMcpServers(projectId),
    refetchOnWindowFocus: true,
  });
}
