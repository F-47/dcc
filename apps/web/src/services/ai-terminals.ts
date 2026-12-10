import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TTerminalSession, TTerminalStart } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

function terminalsKey(projectId: string) {
  return ["ai", "project", projectId, "terminals"] as const;
}

async function getTerminals(projectId: string) {
  const response = await api.get<TApiEnvelope<TTerminalSession[]>>(`/projects/${projectId}/ai/terminals`);
  return response.data.data;
}

export function useGetTerminals(projectId: string) {
  return useQuery({
    queryKey: terminalsKey(projectId),
    queryFn: () => getTerminals(projectId),
  });
}

async function startTerminal(projectId: string, data: TTerminalStart) {
  const response = await api.post<TApiEnvelope<TTerminalSession>>(`/projects/${projectId}/ai/terminals`, data);
  return response.data.data;
}

export function useStartTerminal(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TTerminalStart) => startTerminal(projectId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalsKey(projectId) }),
  });
}

async function closeTerminal(sessionId: string) {
  await api.delete(`/ai/terminals/${sessionId}`);
}

export function useCloseTerminal(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: closeTerminal,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalsKey(projectId) }),
  });
}

export function useRefreshTerminals(projectId: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: terminalsKey(projectId) });
}
