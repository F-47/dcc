import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TAiToolId, TGlobalInstructions, TProjectMemory } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const memoryKeys = {
  instructions: ["ai", "instructions"] as const,
  project: (projectId: string) => ["ai", "project", projectId, "memory"] as const,
};

function memoryUrl(projectId: string, fileName: string) {
  return `/projects/${projectId}/ai/memory/${encodeURIComponent(fileName)}`;
}

async function getGlobalInstructions() {
  const response = await api.get<TApiEnvelope<TGlobalInstructions>>("/ai/instructions");
  return response.data.data;
}

export function useGetGlobalInstructions() {
  return useQuery({
    queryKey: memoryKeys.instructions,
    queryFn: getGlobalInstructions,
    refetchOnWindowFocus: true,
  });
}

async function openInstructions(tool: TAiToolId) {
  await api.post(`/ai/instructions/${tool}/open`);
}

export function useOpenInstructions() {
  return useMutation({
    mutationFn: openInstructions,
  });
}

async function copyInstructions(tool: TAiToolId) {
  const response = await api.post<TApiEnvelope<TGlobalInstructions>>("/ai/instructions/copies", { tool });
  return response.data.data;
}

export function useCopyInstructions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: copyInstructions,
    onSuccess: (instructions) => queryClient.setQueryData(memoryKeys.instructions, instructions),
  });
}

async function getProjectMemory(projectId: string) {
  const response = await api.get<TApiEnvelope<TProjectMemory>>(`/projects/${projectId}/ai/memory`);
  return response.data.data;
}

export function useGetProjectMemory(projectId: string) {
  return useQuery({
    queryKey: memoryKeys.project(projectId),
    queryFn: () => getProjectMemory(projectId),
    refetchOnWindowFocus: true,
  });
}

async function openMemoryFolder(projectId: string) {
  await api.post(`/projects/${projectId}/ai/memory/open-folder`);
}

export function useOpenMemoryFolder(projectId: string) {
  return useMutation({
    mutationFn: () => openMemoryFolder(projectId),
  });
}

async function updateMemory(projectId: string, fileName: string, content: string) {
  await api.put(memoryUrl(projectId, fileName), { content });
}

export function useUpdateMemory(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ fileName, content }: { fileName: string; content: string }) =>
      updateMemory(projectId, fileName, content),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memoryKeys.project(projectId) }),
  });
}

async function removeMemory(projectId: string, fileName: string) {
  await api.delete(memoryUrl(projectId, fileName));
}

export function useRemoveMemory(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fileName: string) => removeMemory(projectId, fileName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: memoryKeys.project(projectId) }),
  });
}
