import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { TERMINAL_EVENTS, type TTerminalSession, type TTerminalStart } from "@dcc/shared";
import { api } from "./axios";
import { createAgentSocket } from "./socket";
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

type TStartTerminalVariables = TTerminalStart & { projectId: string | null };

export function useLiveTerminals() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = createAgentSocket();
    socket.on("connect", () => void queryClient.invalidateQueries({ queryKey: TERMINALS_KEY }));
    socket.on(TERMINAL_EVENTS.sessions, (sessions: TTerminalSession[]) =>
      queryClient.setQueryData(TERMINALS_KEY, sessions),
    );

    return () => {
      socket.disconnect();
    };
  }, [queryClient]);
}

async function startTerminal({ projectId, ...data }: TStartTerminalVariables) {
  const url = projectId ? `/projects/${projectId}/ai/terminals` : "/ai/terminals";
  const response = await api.post<TApiEnvelope<TTerminalSession>>(url, data);
  return response.data.data;
}

export function useStartTerminal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: startTerminal,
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
