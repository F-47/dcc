import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TGitAccount,
  TGitAccountKey,
  TGitGlobalDefault,
  TGitGlobalIdentity,
  TGitIdentityOption,
  TManualGitAccountPayload,
  TRemoveGitLoginQuery,
  TSetGitAccountIdentityPayload,
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";
import { projectKeys } from "../projects/projects";

export const gitAccountKeys = {
  all: ["git-accounts"] as const,
  global: ["git-accounts", "global"] as const,
  identityOptions: ({ host, username }: TGitAccountKey) => ["git-identity-options", host, username] as const,
};

// Accounts decide what projects use, so a change to one refreshes both. Nothing waits for it, because
// a removed account's row would be gone before it could report the result.
function useInvalidateGitAccounts() {
  const queryClient = useQueryClient();

  return () => {
    queryClient.invalidateQueries({ queryKey: projectKeys.all });
    queryClient.invalidateQueries({ queryKey: gitAccountKeys.all });
  };
}

async function getGitAccounts() {
  const response = await api.get<TApiEnvelope<TGitAccount[]>>("/git-accounts");
  return response.data.data;
}

export function useGetGitAccounts() {
  return useQuery({
    queryKey: gitAccountKeys.all,
    queryFn: getGitAccounts,
    refetchOnWindowFocus: "always",
  });
}

async function addGitAccount(payload: TManualGitAccountPayload) {
  const response = await api.post<TApiEnvelope<TGitAccount>>("/git-accounts", payload);
  return response.data.data;
}

export function useAddGitAccount() {
  const invalidateGitAccounts = useInvalidateGitAccounts();

  return useMutation({
    mutationFn: addGitAccount,
    onSuccess: invalidateGitAccounts,
  });
}

type TUpdateGitAccount = {
  account: TGitAccountKey;
  payload: TManualGitAccountPayload;
};

async function updateGitAccount({ account: { host, username }, payload }: TUpdateGitAccount) {
  const response = await api.put<TApiEnvelope<TGitAccount>>("/git-accounts", payload, { params: { host, username } });
  return response.data.data;
}

export function useUpdateGitAccount() {
  const invalidateGitAccounts = useInvalidateGitAccounts();

  return useMutation({
    mutationFn: updateGitAccount,
    onSuccess: invalidateGitAccounts,
  });
}

async function removeGitAccount({ host, username }: TGitAccountKey) {
  const response = await api.delete<TApiEnvelope<null>>("/git-accounts", { params: { host, username } });
  return response.data.data;
}

export function useRemoveGitAccount() {
  const invalidateGitAccounts = useInvalidateGitAccounts();

  return useMutation({
    mutationFn: removeGitAccount,
    onSuccess: invalidateGitAccounts,
  });
}

async function getGitIdentityOptions({ host, username }: TGitAccountKey) {
  const response = await api.get<TApiEnvelope<TGitIdentityOption[]>>("/git-accounts/identity-options", {
    params: { host, username },
  });
  return response.data.data;
}

export function useGetGitIdentityOptions({ host, username }: TGitAccountKey) {
  return useQuery({
    queryKey: gitAccountKeys.identityOptions({ host, username }),
    queryFn: () => getGitIdentityOptions({ host, username }),
  });
}

async function getGlobalGitDefault() {
  const response = await api.get<TApiEnvelope<TGitGlobalDefault>>("/git-accounts/global");
  return response.data.data;
}

export function useGetGlobalGitDefault() {
  return useQuery({
    queryKey: gitAccountKeys.global,
    queryFn: getGlobalGitDefault,
    refetchOnWindowFocus: "always",
  });
}

async function setGlobalGitAccount(key: TGitAccountKey) {
  const response = await api.put<TApiEnvelope<TGitGlobalIdentity>>("/git-accounts/global", key);
  return response.data.data;
}

export function useSetGlobalGitAccount() {
  const invalidateGitAccounts = useInvalidateGitAccounts();

  return useMutation({
    mutationFn: setGlobalGitAccount,
    onSuccess: invalidateGitAccounts,
  });
}

async function setGitAccountIdentity(payload: TSetGitAccountIdentityPayload) {
  const response = await api.put<TApiEnvelope<TGitAccount>>("/git-accounts/identity", payload);
  return response.data.data;
}

export function useSetGitAccountIdentity() {
  const invalidateGitAccounts = useInvalidateGitAccounts();

  return useMutation({
    mutationFn: setGitAccountIdentity,
    onSuccess: invalidateGitAccounts,
  });
}

async function removeGitLogin(params: TRemoveGitLoginQuery) {
  const response = await api.delete<TApiEnvelope<null>>("/git-accounts/login", { params });
  return response.data.data;
}

export function useRemoveGitLogin() {
  const invalidateGitAccounts = useInvalidateGitAccounts();

  return useMutation({
    mutationFn: removeGitLogin,
    onSuccess: invalidateGitAccounts,
  });
}
