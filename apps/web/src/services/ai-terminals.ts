import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import {
  TERMINAL_EVENTS,
  type TAlertHooks,
  type TAiToolId,
  type TTerminalAlert,
  type TTerminalAlertCleared,
  type TTerminalSession,
  type TTerminalStart,
} from "@dcc/shared";
import { askNotificationPermission } from "@/utils/browser-notifications";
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

const ALERTS_KEY = ["ai", "terminal-alerts"] as const;

async function getTerminalAlerts() {
  const response = await api.get<TApiEnvelope<TTerminalAlert[]>>("/ai/terminals/alerts");
  return response.data.data;
}

function toAlertKinds(alerts: TTerminalAlert[]) {
  return new Map(alerts.map((alert) => [alert.sessionId, alert.kind]));
}

export function useGetTerminalAlerts() {
  return useQuery({
    queryKey: ALERTS_KEY,
    queryFn: getTerminalAlerts,
    select: toAlertKinds,
  });
}

function withoutAlert(alerts: TTerminalAlert[] | undefined, sessionId: string) {
  return (alerts ?? []).filter((alert) => alert.sessionId !== sessionId);
}

type TStartTerminalVariables = TTerminalStart & { projectId: string | null };

export function useLiveTerminals(onAlert: (alert: TTerminalAlert) => void) {
  const queryClient = useQueryClient();
  const handleAlert = useEffectEvent(onAlert);

  useEffect(() => {
    const socket = createAgentSocket();
    socket.on("connect", () => {
      void queryClient.invalidateQueries({ queryKey: TERMINALS_KEY });
      void queryClient.invalidateQueries({ queryKey: ALERTS_KEY });
    });
    socket.on(TERMINAL_EVENTS.sessions, (sessions: TTerminalSession[]) =>
      queryClient.setQueryData(TERMINALS_KEY, sessions),
    );
    socket.on(TERMINAL_EVENTS.alert, (alert: TTerminalAlert) => {
      queryClient.setQueryData<TTerminalAlert[]>(ALERTS_KEY, (alerts) => [
        ...withoutAlert(alerts, alert.sessionId),
        alert,
      ]);
      handleAlert(alert);
    });
    socket.on(TERMINAL_EVENTS.alertCleared, ({ sessionId }: TTerminalAlertCleared) =>
      queryClient.setQueryData<TTerminalAlert[]>(ALERTS_KEY, (alerts) => withoutAlert(alerts, sessionId)),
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

async function clearTerminalAlert(sessionId: string) {
  await api.delete(`/ai/terminals/${sessionId}/alert`);
}

export function useClearTerminalAlert() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: clearTerminalAlert,
    onMutate: (sessionId) =>
      queryClient.setQueryData<TTerminalAlert[]>(ALERTS_KEY, (alerts) => withoutAlert(alerts, sessionId)),
  });

  return (sessionId: string) => {
    const alerts = queryClient.getQueryData<TTerminalAlert[]>(ALERTS_KEY) ?? [];
    if (alerts.some((alert) => alert.sessionId === sessionId)) mutation.mutate(sessionId);
  };
}

export function useRefreshTerminals() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TERMINALS_KEY });
}

const ALERT_HOOKS_KEY = ["ai", "alert-hooks"] as const;

async function getAlertHooks() {
  const response = await api.get<TApiEnvelope<TAlertHooks>>("/ai/terminals/alert-hooks");
  return response.data.data;
}

export function useGetAlertHooks() {
  return useQuery({ queryKey: ALERT_HOOKS_KEY, queryFn: getAlertHooks });
}

async function installAlertHooks(tools: TAiToolId[]) {
  const response = await api.post<TApiEnvelope<TAlertHooks>>("/ai/terminals/alert-hooks", { tools });
  return response.data.data;
}

export function useInstallAlertHooks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ALERT_HOOKS_KEY,
    mutationFn: installAlertHooks,
    onSuccess: (hooks) => queryClient.setQueryData(ALERT_HOOKS_KEY, hooks),
  });
}

async function removeAlertHooks(tool: TAiToolId) {
  const response = await api.delete<TApiEnvelope<TAlertHooks>>(`/ai/terminals/alert-hooks/${tool}`);
  return response.data.data;
}

export function useRemoveAlertHooks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ALERT_HOOKS_KEY,
    mutationFn: removeAlertHooks,
    onSuccess: (hooks) => queryClient.setQueryData(ALERT_HOOKS_KEY, hooks),
  });
}

export function useIsChangingAlertHooks() {
  return useIsMutating({ mutationKey: ALERT_HOOKS_KEY }) > 0;
}
