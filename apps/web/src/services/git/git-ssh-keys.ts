import { noop, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TChooseSshKeyPayload,
  TDiscoverSsh,
  TGitAccountKey,
  TGitSshKey,
  TSshDiscovery,
  TSshKeyCheck,
  TSshKeyFile,
  TSshKeyUsage,
  TTrustSshHostPayload,
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";
import { projectKeys } from "../projects/projects";
import { gitAccountKeys } from "./git-accounts";

export const sshKeyKeys = {
  all: ["git-ssh-keys"] as const,
  sites: ["git-ssh-keys", "sites"] as const,
  account: ({ host, username }: TGitAccountKey) => ["git-ssh-keys", host, username] as const,
  usage: ({ host, username }: TGitAccountKey) => ["git-ssh-keys", host, username, "usage"] as const,
};

async function getSshKeyFiles() {
  const response = await api.get<TApiEnvelope<TSshKeyFile[]>>("/git-ssh-keys");
  return response.data.data;
}

const sshKeyFilesQuery = queryOptions({
  queryKey: sshKeyKeys.all,
  queryFn: getSshKeyFiles,
});

export function useGetSshKeyFiles() {
  return useQuery({ ...sshKeyFilesQuery, refetchOnWindowFocus: true });
}

async function getSshSites() {
  const response = await api.get<TApiEnvelope<string[]>>("/git-ssh-keys/sites");
  return response.data.data;
}

export function useGetSshSites() {
  return useQuery({ queryKey: sshKeyKeys.sites, queryFn: getSshSites });
}

async function getSshKey({ host, username }: TGitAccountKey) {
  const response = await api.get<TApiEnvelope<TGitSshKey | null>>("/git-ssh-keys/account", {
    params: { host, username },
  });
  return response.data.data;
}

function sshKeyQuery({ host, username }: TGitAccountKey) {
  return queryOptions({
    queryKey: sshKeyKeys.account({ host, username }),
    queryFn: () => getSshKey({ host, username }),
  });
}

export function useGetSshKey(account: TGitAccountKey) {
  return useQuery({ ...sshKeyQuery(account), refetchOnWindowFocus: true });
}

async function getSshKeyUsage({ host, username }: TGitAccountKey) {
  const response = await api.get<TApiEnvelope<TSshKeyUsage>>("/git-ssh-keys/account/usage", {
    params: { host, username },
  });
  return response.data.data;
}

function sshKeyUsageQuery({ host, username }: TGitAccountKey) {
  return queryOptions({
    queryKey: sshKeyKeys.usage({ host, username }),
    queryFn: () => getSshKeyUsage({ host, username }),
  });
}

export function useGetSshKeyUsage(account: TGitAccountKey) {
  return useQuery(sshKeyUsageQuery(account));
}

export function usePrefetchSshKey(account: TGitAccountKey) {
  const queryClient = useQueryClient();

  return () => {
    queryClient.query(sshKeyFilesQuery).catch(noop);
    queryClient.query(sshKeyQuery(account)).catch(noop);
    queryClient.query(sshKeyUsageQuery(account)).catch(noop);
  };
}

function useInvalidateSshKeys() {
  const queryClient = useQueryClient();

  return () => {
    queryClient.invalidateQueries({ queryKey: sshKeyKeys.all });
    queryClient.invalidateQueries({ queryKey: gitAccountKeys.all });
    queryClient.invalidateQueries({ queryKey: projectKeys.all });
  };
}

async function generateSshKey({ host, username }: TGitAccountKey) {
  const response = await api.post<TApiEnvelope<TGitSshKey>>("/git-ssh-keys/account", { host, username });
  return response.data.data;
}

export function useGenerateSshKey() {
  const invalidateSshKeys = useInvalidateSshKeys();

  return useMutation({
    mutationFn: generateSshKey,
    onSuccess: invalidateSshKeys,
  });
}

async function chooseSshKey(payload: TChooseSshKeyPayload) {
  const response = await api.put<TApiEnvelope<TGitSshKey>>("/git-ssh-keys/account", payload);
  return response.data.data;
}

export function useChooseSshKey() {
  const invalidateSshKeys = useInvalidateSshKeys();

  return useMutation({
    mutationFn: chooseSshKey,
    onSuccess: invalidateSshKeys,
  });
}

async function forgetSshKey({ host, username }: TGitAccountKey) {
  const response = await api.delete<TApiEnvelope<null>>("/git-ssh-keys/account", { params: { host, username } });
  return response.data.data;
}

export function useForgetSshKey() {
  const invalidateSshKeys = useInvalidateSshKeys();

  return useMutation({
    mutationFn: forgetSshKey,
    onSuccess: invalidateSshKeys,
  });
}

async function deleteSshKey(path: string) {
  const response = await api.delete<TApiEnvelope<null>>("/git-ssh-keys", { params: { path } });
  return response.data.data;
}

export function useDeleteSshKey() {
  const invalidateSshKeys = useInvalidateSshKeys();

  return useMutation({
    mutationFn: deleteSshKey,
    onSuccess: invalidateSshKeys,
  });
}

// Each key is tried on each site in turn.
const DISCOVERY_TIMEOUT_MS = 5 * 60_000;

async function discoverSshAccounts(target: TDiscoverSsh) {
  const response = await api.post<TApiEnvelope<TSshDiscovery>>("/git-ssh-keys/discover", target, {
    timeout: DISCOVERY_TIMEOUT_MS,
  });
  return response.data.data;
}

export function useDiscoverSshAccounts() {
  return useMutation({ mutationFn: discoverSshAccounts });
}

// Signing in can take longer than other requests, for example when a server does not answer.
const CHECK_TIMEOUT_MS = 45_000;

async function checkSshKey({ host, username }: TGitAccountKey) {
  const response = await api.post<TApiEnvelope<TSshKeyCheck>>(
    "/git-ssh-keys/account/check",
    { host, username },
    { timeout: CHECK_TIMEOUT_MS },
  );
  return response.data.data;
}

export function useCheckSshKey() {
  return useMutation({ mutationFn: checkSshKey });
}

async function trustSshHost(payload: TTrustSshHostPayload) {
  const response = await api.post<TApiEnvelope<TSshKeyCheck>>("/git-ssh-keys/account/trust-host", payload, {
    timeout: CHECK_TIMEOUT_MS,
  });
  return response.data.data;
}

export function useTrustSshHost() {
  return useMutation({ mutationFn: trustSshHost });
}

async function forgetSshHost({ host, username }: TGitAccountKey) {
  const response = await api.post<TApiEnvelope<TSshKeyCheck>>(
    "/git-ssh-keys/account/forget-host",
    { host, username },
    { timeout: CHECK_TIMEOUT_MS },
  );
  return response.data.data;
}

export function useForgetSshHost() {
  return useMutation({ mutationFn: forgetSshHost });
}
