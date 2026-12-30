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
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";
import { projectKeys } from "../projects/projects";
import { sshKeyKeys } from "./git-ssh-keys";

const gitKeys = {
  overview: (projectId: string) => ["projects", projectId, "git", "overview"] as const,
  status: (projectId: string) => ["projects", projectId, "git", "status"] as const,
  account: (projectId: string) => ["projects", projectId, "git", "account"] as const,
  branches: (projectId: string) => ["projects", projectId, "git", "branches"] as const,
  commits: (projectId: string, params?: TGitCommitsQuery) => ["projects", projectId, "git", "commits", params] as const,
};

async function getGitOverview(projectId: string) {
  const response = await api.get<TApiEnvelope<TGitOverview>>(`/projects/${projectId}/git/overview`);
  return response.data.data;
}

export function useGetGitOverview(projectId: string) {
  return useQuery({
    queryKey: gitKeys.overview(projectId),
    queryFn: () => getGitOverview(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

async function getGitStatus(projectId: string) {
  const response = await api.get<TApiEnvelope<TGitStatus>>(`/projects/${projectId}/git/status`);
  return response.data.data;
}

export function useGetGitStatus(projectId: string) {
  return useQuery({
    queryKey: gitKeys.status(projectId),
    queryFn: () => getGitStatus(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

async function getRepositoryAccount(projectId: string) {
  const response = await api.get<TApiEnvelope<TRepositoryAccount | null>>(`/projects/${projectId}/git/account`);
  return response.data.data;
}

export function useGetRepositoryAccount(projectId: string) {
  return useQuery({
    queryKey: gitKeys.account(projectId),
    queryFn: () => getRepositoryAccount(projectId),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

function useStoreRepositoryAccount(projectId: string) {
  const queryClient = useQueryClient();

  return (repository: TRepositoryAccount) => {
    queryClient.invalidateQueries({ queryKey: projectKeys.all, refetchType: "none" });
    queryClient.invalidateQueries({ queryKey: sshKeyKeys.all });
    queryClient.setQueryData(gitKeys.account(projectId), repository);
  };
}

async function selectRepositoryAccount(projectId: string, payload: TSelectGitAccountPayload) {
  const response = await api.put<TApiEnvelope<TRepositoryAccount>>(`/projects/${projectId}/git/account`, payload);
  return response.data.data;
}

export function useSelectRepositoryAccount(projectId: string) {
  const storeRepositoryAccount = useStoreRepositoryAccount(projectId);

  return useMutation({
    mutationFn: (payload: TSelectGitAccountPayload) => selectRepositoryAccount(projectId, payload),
    onSuccess: storeRepositoryAccount,
  });
}

async function resetRepositoryAccount(projectId: string) {
  const response = await api.delete<TApiEnvelope<TRepositoryAccount>>(`/projects/${projectId}/git/account`);
  return response.data.data;
}

export function useResetRepositoryAccount(projectId: string) {
  const storeRepositoryAccount = useStoreRepositoryAccount(projectId);

  return useMutation({
    mutationFn: () => resetRepositoryAccount(projectId),
    onSuccess: storeRepositoryAccount,
  });
}

async function switchRemoteProtocol(projectId: string, payload: TSwitchRemoteProtocolPayload) {
  // Switching to SSH signs in with the key first, which can take longer than other requests.
  const response = await api.put<TApiEnvelope<TRepositoryAccount>>(
    `/projects/${projectId}/git/account/remote`,
    payload,
    {
      timeout: 45_000,
    },
  );
  return response.data.data;
}

export function useSwitchRemoteProtocol(projectId: string) {
  const storeRepositoryAccount = useStoreRepositoryAccount(projectId);

  return useMutation({
    mutationFn: (payload: TSwitchRemoteProtocolPayload) => switchRemoteProtocol(projectId, payload),
    onSuccess: storeRepositoryAccount,
  });
}

async function checkRepositoryAccount(projectId: string) {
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

async function getGitBranches(projectId: string) {
  const response = await api.get<TApiEnvelope<TGitBranch[]>>(`/projects/${projectId}/git/branches`);
  return response.data.data;
}

export function useGetGitBranches(projectId: string) {
  return useQuery({
    queryKey: gitKeys.branches(projectId),
    queryFn: () => getGitBranches(projectId),
    enabled: Boolean(projectId),
  });
}

async function getGitCommits(projectId: string, params?: TGitCommitsQuery) {
  const response = await api.get<TApiEnvelope<TPaginatedResponse<TGitCommit>>>(`/projects/${projectId}/git/commits`, {
    params,
  });

  return response.data.data;
}

export function useGetGitCommits(projectId: string, params?: TGitCommitsQuery) {
  return useQuery({
    queryKey: gitKeys.commits(projectId, params),
    queryFn: () => getGitCommits(projectId, params),
    enabled: Boolean(projectId),
  });
}
