import { useQuery } from "@tanstack/react-query";
import type { TAiPermissions } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

async function getAiPermissions(projectId: string) {
  const response = await api.get<TApiEnvelope<TAiPermissions>>(`/projects/${projectId}/ai/permissions`);
  return response.data.data;
}

export function useGetAiPermissions(projectId: string) {
  return useQuery({
    queryKey: ["ai", "project", projectId, "permissions"],
    queryFn: () => getAiPermissions(projectId),
    refetchOnWindowFocus: true,
  });
}
