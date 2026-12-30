import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TProjectSummaryState, TSummaryInProgress, TWriteSummary } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const POLL_MS = 2_000;

const summaryKey = (projectId: string) => ["projects", projectId, "summary"] as const;
const inProgressKey = ["summaries", "in-progress"] as const;

async function getProjectSummary(projectId: string) {
  const response = await api.get<TApiEnvelope<TProjectSummaryState>>(`/projects/${projectId}/summary`);
  return response.data.data;
}

export function projectSummaryQuery(projectId: string) {
  return queryOptions({ queryKey: summaryKey(projectId), queryFn: () => getProjectSummary(projectId) });
}

export function useGetProjectSummary(projectId: string) {
  return useQuery({
    ...projectSummaryQuery(projectId),
    refetchInterval: (query) => (query.state.data?.isGenerating ? POLL_MS : false),
  });
}

async function getSummariesInProgress() {
  const response = await api.get<TApiEnvelope<TSummaryInProgress[]>>("/summaries/in-progress");
  return response.data.data;
}

export function useGetSummariesInProgress() {
  return useQuery({
    queryKey: inProgressKey,
    queryFn: getSummariesInProgress,
    refetchInterval: (query) => (query.state.data?.length ? POLL_MS : false),
  });
}

async function generateProjectSummary(projectId: string, request: TWriteSummary) {
  const response = await api.post<TApiEnvelope<TProjectSummaryState>>(`/projects/${projectId}/summary`, request);
  return response.data.data;
}

export function useGenerateProjectSummary(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: TWriteSummary) => generateProjectSummary(projectId, request),
    onSuccess: (state) => {
      queryClient.setQueryData(summaryKey(projectId), state);
      return queryClient.invalidateQueries({ queryKey: inProgressKey });
    },
  });
}
