import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TAiToolId, TMcpAccess, TMcpServers } from "@deveye/shared";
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
  return useQuery({ queryKey: mcpKeys.access, queryFn: getMcpAccess, refetchOnWindowFocus: true });
}

type TMcpChange =
  | { kind: "access"; isOn: boolean }
  | { kind: "look-only"; isOn: boolean }
  | { kind: "connection"; tool: TAiToolId; isOn: boolean };

async function changeMcpAccess(change: TMcpChange) {
  const url = "/ai/deveye-mcp";
  const send = () => {
    if (change.kind === "look-only") {
      return api.put<TApiEnvelope<TMcpAccess>>(`${url}/look-only`, { isLookOnly: change.isOn });
    }
    const path = change.kind === "connection" ? `${url}/connections/${change.tool}` : url;
    return change.isOn ? api.put<TApiEnvelope<TMcpAccess>>(path) : api.delete<TApiEnvelope<TMcpAccess>>(path);
  };

  return (await send()).data.data;
}

export function useChangeMcpAccess() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: changeMcpAccess,
    onSuccess: (access) => {
      queryClient.setQueryData(mcpKeys.access, access);
      return queryClient.invalidateQueries({ queryKey: mcpKeys.servers() });
    },
  });
}
