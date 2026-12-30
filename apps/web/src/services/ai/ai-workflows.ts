import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TAiWorkflow,
  TAiWorkflowCopy,
  TAiWorkflowCreate,
  TAiWorkflowTool,
  TAiWorkflowUpdate,
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const aiWorkflowKeys = {
  list: (projectId?: string) => ["ai", "workflows", projectId ?? "global"] as const,
};

function workflowsUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/workflows` : "/ai/workflows";
}

async function getAiWorkflows(projectId?: string) {
  const response = await api.get<TApiEnvelope<TAiWorkflow[]>>(workflowsUrl(projectId));
  return response.data.data;
}

export function useGetAiWorkflows(projectId?: string) {
  return useQuery({
    queryKey: aiWorkflowKeys.list(projectId),
    queryFn: () => getAiWorkflows(projectId),
    refetchOnWindowFocus: true,
  });
}

async function createAiWorkflow(workflow: TAiWorkflowCreate, projectId?: string) {
  const response = await api.post<TApiEnvelope<TAiWorkflow>>(workflowsUrl(projectId), workflow);
  return response.data.data;
}

export function useCreateAiWorkflow(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (workflow: TAiWorkflowCreate) => createAiWorkflow(workflow, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiWorkflowKeys.list(projectId) }),
  });
}

async function updateAiWorkflow({ tool, name, description, steps }: TAiWorkflowCreate, projectId?: string) {
  const changes: TAiWorkflowUpdate = { description, steps };
  const response = await api.put<TApiEnvelope<TAiWorkflow>>(
    `${workflowsUrl(projectId)}/${encodeURIComponent(name)}`,
    changes,
    { params: { tool } },
  );
  return response.data.data;
}

export function useUpdateAiWorkflow(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (workflow: TAiWorkflowCreate) => updateAiWorkflow(workflow, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiWorkflowKeys.list(projectId) }),
  });
}

async function copyAiWorkflow(name: string, copy: TAiWorkflowCopy, projectId?: string) {
  const response = await api.post<TApiEnvelope<TAiWorkflow>>(
    `${workflowsUrl(projectId)}/${encodeURIComponent(name)}/copies`,
    copy,
  );
  return response.data.data;
}

export function useCopyAiWorkflow(name: string, projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (copy: TAiWorkflowCopy) => copyAiWorkflow(name, copy, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiWorkflowKeys.list(projectId) }),
  });
}

async function removeAiWorkflow(workflow: { name: string; tool: TAiWorkflowTool }, projectId?: string) {
  await api.delete(`${workflowsUrl(projectId)}/${encodeURIComponent(workflow.name)}`, {
    params: { tool: workflow.tool },
  });
}

export function useRemoveAiWorkflow(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (workflow: { name: string; tool: TAiWorkflowTool }) => removeAiWorkflow(workflow, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiWorkflowKeys.list(projectId) }),
  });
}
