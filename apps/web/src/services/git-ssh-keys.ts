import { noop, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TChooseSshKeyPayload,
  TGitAccountKey,
  TGitSshKey,
  TSshKeyCheck,
  TSshKeyFile,
  TSshKeyUsage,
  TTrustSshHostPayload,
} from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getSshKeyFiles() {
  const response = await api.get<TApiEnvelope<TSshKeyFile[]>>("/git-ssh-keys");
  return response.data.data;
}

const sshKeyFilesQuery = queryOptions({
  queryKey: ["git-ssh-keys"],
  queryFn: getSshKeyFiles,
});

export function useGetSshKeyFiles() {
  return useQuery({ ...sshKeyFilesQuery, refetchOnWindowFocus: true });
}

export async function getSshKey({ host, username }: TGitAccountKey) {
  const response = await api.get<TApiEnvelope<TGitSshKey | null>>("/git-ssh-keys/account", {
    params: { host, username },
  });
  return response.data.data;
}

function sshKeyQuery({ host, username }: TGitAccountKey) {
  return queryOptions({
    queryKey: ["git-ssh-keys", host, username],
    queryFn: () => getSshKey({ host, username }),
  });
}

export function useGetSshKey(account: TGitAccountKey) {
  return useQuery({ ...sshKeyQuery(account), refetchOnWindowFocus: true });
}

export async function getSshKeyUsage({ host, username }: TGitAccountKey) {
  const response = await api.get<TApiEnvelope<TSshKeyUsage>>("/git-ssh-keys/account/usage", {
    params: { host, username },
  });
  return response.data.data;
}

function sshKeyUsageQuery({ host, username }: TGitAccountKey) {
  return queryOptions({
    queryKey: ["git-ssh-keys", host, username, "usage"],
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
    queryClient.invalidateQueries({ queryKey: ["git-ssh-keys"] });
    queryClient.invalidateQueries({ queryKey: ["git-accounts"] });
    queryClient.invalidateQueries({ queryKey: ["projects"] });
  };
}

export async function generateSshKey({ host, username }: TGitAccountKey) {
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

export async function chooseSshKey(payload: TChooseSshKeyPayload) {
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

export async function forgetSshKey({ host, username }: TGitAccountKey) {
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

export async function deleteSshKey(path: string) {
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

// Signing in can take longer than other requests, for example when a server does not answer.
const CHECK_TIMEOUT_MS = 45_000;

export async function checkSshKey({ host, username }: TGitAccountKey) {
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

export async function trustSshHost(payload: TTrustSshHostPayload) {
  const response = await api.post<TApiEnvelope<TSshKeyCheck>>("/git-ssh-keys/account/trust-host", payload, {
    timeout: CHECK_TIMEOUT_MS,
  });
  return response.data.data;
}

export function useTrustSshHost() {
  return useMutation({ mutationFn: trustSshHost });
}

export async function forgetSshHost({ host, username }: TGitAccountKey) {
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
