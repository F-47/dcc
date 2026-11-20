import { useQuery } from "@tanstack/react-query";
import type {
  TGitBranch,
  TGitCommit,
  TGitCommitsQuery,
  TGitOverview,
  TGitStatus,
  TPaginatedResponse,
} from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getGitOverview(projectId: string) {
  const response = await api.get<TApiEnvelope<TGitOverview>>(`/projects/${projectId}/git/overview`);
  return response.data.data;
}

export function useGetGitOverview(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "git", "overview"],
    queryFn: () => getGitOverview(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

export async function getGitStatus(projectId: string) {
  const response = await api.get<TApiEnvelope<TGitStatus>>(`/projects/${projectId}/git/status`);
  return response.data.data;
}

export function useGetGitStatus(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "git", "status"],
    queryFn: () => getGitStatus(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

export async function getGitBranches(projectId: string) {
  const response = await api.get<TApiEnvelope<TGitBranch[]>>(`/projects/${projectId}/git/branches`);
  return response.data.data;
}

export function useGetGitBranches(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "git", "branches"],
    queryFn: () => getGitBranches(projectId),
    enabled: Boolean(projectId),
  });
}

export async function getGitCommits(projectId: string, params?: TGitCommitsQuery) {
  const response = await api.get<TApiEnvelope<TPaginatedResponse<TGitCommit>>>(`/projects/${projectId}/git/commits`, {
    params,
  });

  return response.data.data;
}

export function useGetGitCommits(projectId: string, params?: TGitCommitsQuery) {
  return useQuery({
    queryKey: ["projects", projectId, "git", "commits", params],
    queryFn: () => getGitCommits(projectId, params),
    enabled: Boolean(projectId),
  });
}
