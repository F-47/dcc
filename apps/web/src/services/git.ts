import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TGitBranch,
  TGitCommit,
  TGitCommitsQuery,
  TGitConnectionCheck,
  TGitOverview,
  TGitStatus,
  TPaginatedResponse,
  TRepositoryAccount,
  TSelectGitAccountPayload,
  TSwitchRemoteProtocolPayload,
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

export async function getRepositoryAccount(projectId: string) {
  const response = await api.get<TApiEnvelope<TRepositoryAccount | null>>(`/projects/${projectId}/git/account`);
  return response.data.data;
}

export function useGetRepositoryAccount(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "git", "account"],
    queryFn: () => getRepositoryAccount(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

export async function selectRepositoryAccount(projectId: string, payload: TSelectGitAccountPayload) {
  const response = await api.put<TApiEnvelope<TRepositoryAccount>>(`/projects/${projectId}/git/account`, payload);
  return response.data.data;
}

export function useSelectRepositoryAccount(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TSelectGitAccountPayload) => selectRepositoryAccount(projectId, payload),
    onSuccess: (repository) => {
      queryClient.invalidateQueries({ queryKey: ["projects"], refetchType: "none" });
      queryClient.invalidateQueries({ queryKey: ["git-ssh-keys"] });
      queryClient.setQueryData(["projects", projectId, "git", "account"], repository);
    },
  });
}

export async function resetRepositoryAccount(projectId: string) {
  const response = await api.delete<TApiEnvelope<TRepositoryAccount>>(`/projects/${projectId}/git/account`);
  return response.data.data;
}

export function useResetRepositoryAccount(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => resetRepositoryAccount(projectId),
    onSuccess: (repository) => {
      queryClient.invalidateQueries({ queryKey: ["projects"], refetchType: "none" });
      queryClient.invalidateQueries({ queryKey: ["git-ssh-keys"] });
      queryClient.setQueryData(["projects", projectId, "git", "account"], repository);
    },
  });
}

export async function switchRemoteProtocol(projectId: string, payload: TSwitchRemoteProtocolPayload) {
  // Switching to SSH signs in with the key first, which can take longer than other requests.
  const response = await api.put<TApiEnvelope<TRepositoryAccount>>(`/projects/${projectId}/git/account/remote`, payload, {
    timeout: 45_000,
  });
  return response.data.data;
}

export function useSwitchRemoteProtocol(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TSwitchRemoteProtocolPayload) => switchRemoteProtocol(projectId, payload),
    onSuccess: (repository) => {
      queryClient.invalidateQueries({ queryKey: ["projects"], refetchType: "none" });
      queryClient.invalidateQueries({ queryKey: ["git-ssh-keys"] });
      queryClient.setQueryData(["projects", projectId, "git", "account"], repository);
    },
  });
}

export async function checkRepositoryAccount(projectId: string) {
  // Signing in over SSH first can take longer than other requests.
  const response = await api.post<TApiEnvelope<TGitConnectionCheck>>(
    `/projects/${projectId}/git/account/check`,
    undefined,
    { timeout: 45_000 },
  );
  return response.data.data;
}

export function useCheckRepositoryAccount(projectId: string) {
  return useMutation({
    mutationFn: () => checkRepositoryAccount(projectId),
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
