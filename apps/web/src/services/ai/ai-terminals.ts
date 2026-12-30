import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import {
  TERMINAL_EVENTS,
  type TAiChoice,
  type TAiToolId,
  type TAlertHooks,
  type TChangeUiWithAi,
  type TGiveTodosToAi,
  type TShellId,
  type TStartableTool,
  type TTerminalAlert,
  type TTerminalAlertCleared,
  type TTerminalSession,
} from "@deveye/shared";
import { askNotificationPermission } from "@/utils/alerts/terminal-notifications";
import { api } from "../api/axios";
import { createAgentSocket } from "../api/socket";
import type { TApiEnvelope } from "../api/types";

const terminalKeys = {
  shells: ["ai", "terminal-shells"] as const,
  sessions: ["ai", "terminals"] as const,
  alerts: ["ai", "terminal-alerts"] as const,
  alertHooks: ["ai", "alert-hooks"] as const,
};

async function getTerminals() {
  const response = await api.get<TApiEnvelope<TTerminalSession[]>>("/ai/terminals");
  return response.data.data;
}

export function useGetTerminals() {
  return useQuery({
    queryKey: terminalKeys.sessions,
    queryFn: getTerminals,
  });
}

async function getShells() {
  const response = await api.get<TApiEnvelope<TShellId[]>>("/ai/terminals/shells");
  return response.data.data;
}

export function useGetShells() {
  return useQuery({
    queryKey: terminalKeys.shells,
    queryFn: getShells,
    staleTime: Infinity,
  });
}

async function getTerminalAlerts() {
  const response = await api.get<TApiEnvelope<TTerminalAlert[]>>("/ai/terminals/alerts");
  return response.data.data;
}

function toAlertKinds(alerts: TTerminalAlert[]) {
  return new Map(alerts.map((alert) => [alert.sessionId, alert.kind]));
}

export function useGetTerminalAlerts() {
  return useQuery({
    queryKey: terminalKeys.alerts,
    queryFn: getTerminalAlerts,
    select: toAlertKinds,
  });
}

function withoutAlert(alerts: TTerminalAlert[] | undefined, sessionId: string) {
  return (alerts ?? []).filter((alert) => alert.sessionId !== sessionId);
}

type TStartTerminalVariables = { tool: TStartableTool; projectId: string | null };

export function useLiveTerminals(onAlert: (alert: TTerminalAlert) => void) {
  const queryClient = useQueryClient();
  const handleAlert = useEffectEvent(onAlert);

  useEffect(() => {
    const socket = createAgentSocket();
    socket.on("connect", () => {
      void queryClient.invalidateQueries({ queryKey: terminalKeys.sessions });
      void queryClient.invalidateQueries({ queryKey: terminalKeys.alerts });
    });
    socket.on(TERMINAL_EVENTS.sessions, (sessions: TTerminalSession[]) =>
      queryClient.setQueryData(terminalKeys.sessions, sessions),
    );
    socket.on(TERMINAL_EVENTS.alert, (alert: TTerminalAlert) => {
      queryClient.setQueryData<TTerminalAlert[]>(terminalKeys.alerts, (alerts) => [
        ...withoutAlert(alerts, alert.sessionId),
        alert,
      ]);
      handleAlert(alert);
    });
    socket.on(TERMINAL_EVENTS.alertCleared, ({ sessionId }: TTerminalAlertCleared) =>
      queryClient.setQueryData<TTerminalAlert[]>(terminalKeys.alerts, (alerts) => withoutAlert(alerts, sessionId)),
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
    onMutate: askNotificationPermission,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalKeys.sessions }),
  });
}

async function giveTodosToAi(projectId: string, data: TGiveTodosToAi) {
  const response = await api.post<TApiEnvelope<TTerminalSession>>(`/projects/${projectId}/todos/give-to-ai`, data);
  return response.data.data;
}

export function useGiveTodosToAi(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TGiveTodosToAi) => giveTodosToAi(projectId, data),
    onMutate: askNotificationPermission,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalKeys.sessions }),
  });
}

async function changeUiWithAi(data: TChangeUiWithAi) {
  const response = await api.post<TApiEnvelope<TTerminalSession>>("/ui-config/change-with-ai", data);
  return response.data.data;
}

export function useChangeUiWithAi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: changeUiWithAi,
    onMutate: askNotificationPermission,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalKeys.sessions }),
  });
}

type TFixTestsVariables = TAiChoice & { runId: string };

async function fixTestsWithAi(projectId: string, { runId, ...data }: TFixTestsVariables) {
  const url = `/projects/${projectId}/test-runs/${runId}/fix-with-ai`;
  const response = await api.post<TApiEnvelope<TTerminalSession>>(url, data);
  return response.data.data;
}

export function useFixTestsWithAi(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: TFixTestsVariables) => fixTestsWithAi(projectId, variables),
    onMutate: askNotificationPermission,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalKeys.sessions }),
  });
}

async function closeTerminal(sessionId: string) {
  await api.delete(`/ai/terminals/${sessionId}`);
}

export function useCloseTerminal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: closeTerminal,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalKeys.sessions }),
  });
}

async function clearTerminalAlert(sessionId: string) {
  await api.delete(`/ai/terminals/${sessionId}/alert`);
}

export function useClearTerminalAlert() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: clearTerminalAlert,
    onMutate: (sessionId) =>
      queryClient.setQueryData<TTerminalAlert[]>(terminalKeys.alerts, (alerts) => withoutAlert(alerts, sessionId)),
  });

  return (sessionId: string) => {
    const alerts = queryClient.getQueryData<TTerminalAlert[]>(terminalKeys.alerts) ?? [];
    if (alerts.some((alert) => alert.sessionId === sessionId)) mutation.mutate(sessionId);
  };
}

export function useRefreshTerminals() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: terminalKeys.sessions });
}

async function getAlertHooks() {
  const response = await api.get<TApiEnvelope<TAlertHooks>>("/ai/terminals/alert-hooks");
  return response.data.data;
}

export function useGetAlertHooks() {
  return useQuery({ queryKey: terminalKeys.alertHooks, queryFn: getAlertHooks });
}

async function installAlertHooks(tools: TAiToolId[]) {
  const response = await api.post<TApiEnvelope<TAlertHooks>>("/ai/terminals/alert-hooks", { tools });
  return response.data.data;
}

export function useInstallAlertHooks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: terminalKeys.alertHooks,
    mutationFn: installAlertHooks,
    onSuccess: (hooks) => queryClient.setQueryData(terminalKeys.alertHooks, hooks),
  });
}

async function removeAlertHooks(tool: TAiToolId) {
  const response = await api.delete<TApiEnvelope<TAlertHooks>>(`/ai/terminals/alert-hooks/${tool}`);
  return response.data.data;
}

export function useRemoveAlertHooks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: terminalKeys.alertHooks,
    mutationFn: removeAlertHooks,
    onSuccess: (hooks) => queryClient.setQueryData(terminalKeys.alertHooks, hooks),
  });
}

export function useIsChangingAlertHooks() {
  return useIsMutating({ mutationKey: terminalKeys.alertHooks }) > 0;
}
