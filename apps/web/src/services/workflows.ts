import { useMutation, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import type { TWorkflow, TWorkflowPayload } from "@deveye/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";
import { devServerKeys } from "./dev-servers/dev-servers";

const workflowKeys = {
  all: ["workflows"] as const,
  detail: (id: string) => ["workflows", id] as const,
};

function isRunning(workflow: TWorkflow) {
  return workflow.run?.status === "RUNNING";
}

function hasStartedServers({ run }: TWorkflow) {
  return run !== null && run.status !== "STOPPED" && run.steps.some((step) => step.serverId !== null);
}

function pollList(query: Query<TWorkflow[]>) {
  if (query.state.data?.some(isRunning)) return 1_000;

  return query.state.data?.some(hasStartedServers) ? 5_000 : false;
}

async function getWorkflows() {
  const response = await api.get<TApiEnvelope<TWorkflow[]>>("/workflows");
  return response.data.data;
}

export function useGetWorkflows() {
  return useQuery({ queryKey: workflowKeys.all, queryFn: getWorkflows, refetchInterval: pollList });
}

async function getWorkflow(id: string) {
  const response = await api.get<TApiEnvelope<TWorkflow>>(`/workflows/${id}`);
  return response.data.data;
}

export function useGetWorkflow(id: string) {
  return useQuery({ queryKey: workflowKeys.detail(id), queryFn: () => getWorkflow(id), enabled: Boolean(id) });
}

function useInvalidateWorkflows() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: workflowKeys.all }),
      queryClient.invalidateQueries({ queryKey: devServerKeys.all }),
    ]);
}

async function saveWorkflow({ id, data }: { id?: number; data: TWorkflowPayload }) {
  const response = id
    ? await api.put<TApiEnvelope<TWorkflow>>(`/workflows/${id}`, data)
    : await api.post<TApiEnvelope<TWorkflow>>("/workflows", data);
  return response.data.data;
}

export function useSaveWorkflow() {
  const invalidate = useInvalidateWorkflows();

  return useMutation({ mutationFn: saveWorkflow, onSuccess: invalidate });
}

export type TWorkflowAction = {
  id: number;
  action: "run" | "stop" | "delete";
};

async function runWorkflowAction({ id, action }: TWorkflowAction) {
  if (action === "delete") {
    await api.delete(`/workflows/${id}`);
    return;
  }

  await api.post(`/workflows/${id}/${action}`);
}

export function useWorkflowAction() {
  const invalidate = useInvalidateWorkflows();

  return useMutation({ mutationFn: runWorkflowAction, onSuccess: invalidate });
}
