import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TMcpAccess, TMcpServers } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const mcpKeys = {
  access: ["ai", "deveye-mcp"] as const,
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

async function getMcpAccess() {
  const response = await api.get<TApiEnvelope<TMcpAccess>>("/ai/deveye-mcp");
  return response.data.data;
}

export function useGetMcpAccess() {
  return useQuery({ queryKey: mcpKeys.access, queryFn: getMcpAccess });
}

async function setMcpAccess(isOn: boolean) {
  const url = "/ai/deveye-mcp";
  const response = await (isOn ? api.put<TApiEnvelope<TMcpAccess>>(url) : api.delete<TApiEnvelope<TMcpAccess>>(url));
  return response.data.data;
}

export function useSetMcpAccess() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setMcpAccess,
    onSuccess: (access) => queryClient.setQueryData(mcpKeys.access, access),
  });
}
