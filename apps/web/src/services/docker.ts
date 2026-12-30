import { useQuery } from "@tanstack/react-query";
import type { TDockerOverview } from "@deveye/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const dockerKeys = {
  overview: (projectId: string) => ["projects", projectId, "docker"] as const,
};

async function getDockerOverview(projectId: string) {
  const response = await api.get<TApiEnvelope<TDockerOverview>>(`/projects/${projectId}/docker`);
  return response.data.data;
}

export function useGetDockerOverview(projectId: string) {
  return useQuery({
    queryKey: dockerKeys.overview(projectId),
    queryFn: () => getDockerOverview(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}
