import { useMutation, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import type { TDevServer, TStartDevServerPayload } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export const devServerKeys = {
  all: ["dev-servers"] as const,
  byProject: (projectId: string) => ["projects", projectId, "dev-servers"] as const,
};

function pollInterval(query: Query<TDevServer[]>) {
  const servers = query.state.data ?? [];

  if (servers.some((server) => server.status === "STARTING" || server.status === "STOPPING")) return 1_000;
  if (servers.some((server) => server.status === "RUNNING")) return 5_000;

  return false;
}

export async function getDevServers() {
  const response = await api.get<TApiEnvelope<TDevServer[]>>("/projects/dev-servers");
  return response.data.data;
}

export function useGetDevServers() {
  return useQuery({
    queryKey: devServerKeys.all,
    queryFn: getDevServers,
    refetchInterval: pollInterval,
  });
}

export async function getProjectDevServers(projectId: string) {
  const response = await api.get<TApiEnvelope<TDevServer[]>>(`/projects/${projectId}/dev-servers`);
  return response.data.data;
}

export function useGetProjectDevServers(projectId: string) {
  return useQuery({
    queryKey: devServerKeys.byProject(projectId),
    queryFn: () => getProjectDevServers(projectId),
    enabled: Boolean(projectId),
    refetchInterval: pollInterval,
  });
}

export async function startDevServer(projectId: string, data: TStartDevServerPayload) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/dev-servers`, data);
  return response.data.data;
}

export async function stopDevServer(projectId: string, serverId: string) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/dev-servers/${serverId}/stop`);
  return response.data.data;
}

export async function restartDevServer(projectId: string, serverId: string) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/dev-servers/${serverId}/restart`);
  return response.data.data;
}

function useInvalidateDevServers() {
  const queryClient = useQueryClient();

  return (projectId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: devServerKeys.all }),
      queryClient.invalidateQueries({ queryKey: devServerKeys.byProject(projectId) }),
    ]);
}

export function useStartDevServer(projectId: string) {
  const invalidate = useInvalidateDevServers();

  return useMutation({
    mutationFn: (data: TStartDevServerPayload) => startDevServer(projectId, data),
    onSuccess: () => invalidate(projectId),
  });
}

export async function deleteDevServer(projectId: string, serverId: string) {
  await api.delete(`/projects/${projectId}/dev-servers/${serverId}`);
}

export type TDevServerAction = {
  projectId: string;
  serverId: string;
  action: "stop" | "restart" | "delete";
};

const ACTIONS: Record<TDevServerAction["action"], (projectId: string, serverId: string) => Promise<unknown>> = {
  stop: stopDevServer,
  restart: restartDevServer,
  delete: deleteDevServer,
};

export function useDevServerAction() {
  const invalidate = useInvalidateDevServers();

  return useMutation({
    mutationFn: ({ projectId, serverId, action }: TDevServerAction) => ACTIONS[action](projectId, serverId),
    onSuccess: (_result, { projectId }) => invalidate(projectId),
  });
}

export function countDevServers(servers: TDevServer[]) {
  return {
    total: servers.length,
    running: servers.filter((server) => server.status === "RUNNING").length,
    stopped: servers.filter((server) => server.status === "STOPPED" || server.status === "CRASHED").length,
  };
}
