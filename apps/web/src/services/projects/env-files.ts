import { useQuery } from "@tanstack/react-query";
import type { TEnvFile, TEnvFileText, TEnvValue } from "@dcc/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const envFileKeys = {
  project: (projectId: string) => ["projects", projectId, "env-files"] as const,
  value: (projectId: string, path: string, key: string) => ["projects", projectId, "env-files", path, key] as const,
};

async function getEnvFiles(projectId: string) {
  const response = await api.get<TApiEnvelope<TEnvFile[]>>(`/projects/${projectId}/env-files`);
  return response.data.data;
}

export function useGetEnvFiles(projectId: string) {
  return useQuery({
    queryKey: envFileKeys.project(projectId),
    queryFn: () => getEnvFiles(projectId),
    enabled: Boolean(projectId),
  });
}

export async function getEnvFileText(projectId: string, path: string) {
  const response = await api.get<TApiEnvelope<TEnvFileText>>(`/projects/${projectId}/env-files/content`, {
    params: { path },
  });
  return response.data.data.text;
}

async function getEnvValue(projectId: string, path: string, key: string) {
  const response = await api.get<TApiEnvelope<TEnvValue>>(`/projects/${projectId}/env-files/value`, {
    params: { path, key },
  });
  return response.data.data.value;
}

// A secret stays in memory only while something on screen shows it.
export function useGetEnvValue(projectId: string, path: string, key: string, enabled: boolean) {
  return useQuery({
    queryKey: envFileKeys.value(projectId, path, key),
    queryFn: () => getEnvValue(projectId, path, key),
    enabled,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
}
