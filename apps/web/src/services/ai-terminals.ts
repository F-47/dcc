import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TTerminalSession, TTerminalStart } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

const TERMINALS_KEY = ["ai", "terminals"] as const;

async function getTerminals() {
  const response = await api.get<TApiEnvelope<TTerminalSession[]>>("/ai/terminals");
  return response.data.data;
}

export function useGetTerminals() {
  return useQuery({
    queryKey: TERMINALS_KEY,
    queryFn: getTerminals,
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TERMINALS_KEY }),
  });
}

async function closeTerminal(sessionId: string) {
  await api.delete(`/ai/terminals/${sessionId}`);
}

export function useCloseTerminal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: closeTerminal,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TERMINALS_KEY }),
  });
}

export function useRefreshTerminals() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TERMINALS_KEY });
}
