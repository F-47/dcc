import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TGitAccount,
  TGitAccountKey,
  TGitGlobalIdentity,
  TGitIdentityOption,
  TRemoveGitLoginQuery,
  TSetGitAccountIdentityPayload,
} from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getGitAccounts() {
  const response = await api.get<TApiEnvelope<TGitAccount[]>>("/git-accounts");
  return response.data.data;
}

export function useGetGitAccounts() {
  return useQuery({
    queryKey: ["git-accounts"],
    queryFn: getGitAccounts,
    refetchOnWindowFocus: true,
  });
}

export async function getGitIdentityOptions({ host, username }: TGitAccountKey) {
  const response = await api.get<TApiEnvelope<TGitIdentityOption[]>>("/git-accounts/identity-options", {
    params: { host, username },
  });
  return response.data.data;
}

export function useGetGitIdentityOptions({ host, username }: TGitAccountKey) {
  return useQuery({
    queryKey: ["git-identity-options", host, username],
    queryFn: () => getGitIdentityOptions({ host, username }),
  });
}

export async function getGlobalGitIdentity() {
  const response = await api.get<TApiEnvelope<TGitGlobalIdentity>>("/git-accounts/global");
  return response.data.data;
}

export function useGetGlobalGitIdentity() {
  return useQuery({
    queryKey: ["git-accounts", "global"],
    queryFn: getGlobalGitIdentity,
    refetchOnWindowFocus: true,
  });
}

export async function setGlobalGitAccount(key: TGitAccountKey) {
  const response = await api.put<TApiEnvelope<TGitGlobalIdentity>>("/git-accounts/global", key);
  return response.data.data;
}

export function useSetGlobalGitAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setGlobalGitAccount,
    onSuccess: (identity) => {
      queryClient.setQueryData(["git-accounts", "global"], identity);
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export async function setGitAccountIdentity(payload: TSetGitAccountIdentityPayload) {
  const response = await api.put<TApiEnvelope<TGitAccount>>("/git-accounts/identity", payload);
  return response.data.data;
}

export function useSetGitAccountIdentity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setGitAccountIdentity,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      return queryClient.invalidateQueries({ queryKey: ["git-accounts"] });
    },
  });
}

export async function removeGitLogin(params: TRemoveGitLoginQuery) {
  const response = await api.delete<TApiEnvelope<null>>("/git-accounts/login", { params });
  return response.data.data;
}

export function useRemoveGitLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeGitLogin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["git-accounts"] });
    },
  });
}
