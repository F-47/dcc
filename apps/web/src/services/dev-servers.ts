import { useQuery } from "@tanstack/react-query";
import type { TDevServer, TStartDevServerPayload, TStartDevServerRequest } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getDevServers() {
  const response = await api.get<TApiEnvelope<TDevServer[]>>("/projects/dev-servers");
  return response.data;
}

export function useGetDevServers() {
  return useQuery({
    queryKey: ["dev-servers"],
    queryFn: getDevServers,
  });
}

export async function getProjectDevServers(projectId: string) {
  const response = await api.get<TApiEnvelope<TDevServer[]>>(`/projects/${projectId}/dev-servers`);
  return response.data;
}

export function useGetProjectDevServers(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "dev-servers"],
    queryFn: () => getProjectDevServers(projectId),
    enabled: Boolean(projectId),
  });
}

export async function startDevServer(projectId: string, data: TStartDevServerRequest) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/dev-servers`, data);
  return response.data;
}

export async function stopDevServer(projectId: string, serverId: string) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/dev-servers/${serverId}/stop`);
  return response.data;
}

export async function restartDevServer(projectId: string, serverId: string) {
  const response = await api.post<TApiEnvelope<TDevServer>>(`/projects/${projectId}/dev-servers/${serverId}/restart`);
  return response.data;
}
