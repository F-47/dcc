import { useQuery } from "@tanstack/react-query";
import type { TDockerOverview } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

async function getDockerOverview(projectId: string) {
  const response = await api.get<TApiEnvelope<TDockerOverview>>(`/projects/${projectId}/docker`);
  return response.data.data;
}

export function useGetDockerOverview(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "docker"],
    queryFn: () => getDockerOverview(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}
