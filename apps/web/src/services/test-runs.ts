import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TDevServer, TStartTestRunPayload } from "@deveye/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";
import { stopDevServer } from "./dev-servers/dev-servers";

export type TTestOutcome = "running" | "passed" | "failed" | "stopped";

export function testOutcome(run: Pick<TDevServer, "status" | "exitCode">): TTestOutcome {
  if (run.status === "CRASHED") return "failed";
  if (run.status !== "STOPPED") return "running";

  return run.exitCode === 0 ? "passed" : "stopped";
}

const testRunKeys = {
  project: (projectId: string) => ["projects", projectId, "test-runs"] as const,
};

async function getTestRuns(projectId: string) {
  const response = await api.get<TApiEnvelope<TDevServer[]>>(`/projects/${projectId}/test-runs`);
  return response.data.data;
}

export function useGetTestRuns(projectId: string) {
  return useQuery({
    queryKey: testRunKeys.project(projectId),
    queryFn: () => getTestRuns(projectId),
    enabled: Boolean(projectId),
    refetchInterval: (query) => (query.state.data?.some((run) => testOutcome(run) === "running") ? 1_000 : false),
  });
}

async function startTestRun(projectId: string, data: TStartTestRunPayload) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/test-runs`, data);
  return response.data.data;
}

export function useStartTestRun(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TStartTestRunPayload) => startTestRun(projectId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: testRunKeys.project(projectId) }),
  });
}

export function useStopTestRun(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: stopDevServer,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: testRunKeys.project(projectId) }),
  });
}
