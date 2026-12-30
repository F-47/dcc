import { useQuery } from "@tanstack/react-query";
import type { TAiPermissions } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const permissionKeys = {
  project: (projectId: string) => ["ai", "project", projectId, "permissions"] as const,
};

async function getAiPermissions(projectId: string) {
  const response = await api.get<TApiEnvelope<TAiPermissions>>(`/projects/${projectId}/ai/permissions`);
  return response.data.data;
}

export function useGetAiPermissions(projectId: string) {
  return useQuery({
    queryKey: permissionKeys.project(projectId),
    queryFn: () => getAiPermissions(projectId),
    refetchOnWindowFocus: true,
  });
}
