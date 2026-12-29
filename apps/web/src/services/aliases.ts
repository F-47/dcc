import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TAlias, TAliases, TAliasShellId, TFoundAlias } from "@dcc/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const aliasesKey = ["aliases"] as const;

async function getAliases() {
  const response = await api.get<TApiEnvelope<TAliases>>("/aliases");
  return response.data.data;
}

export function useGetAliases() {
  return useQuery({ queryKey: aliasesKey, queryFn: getAliases });
}

async function getExistingAliases() {
  const response = await api.get<TApiEnvelope<TFoundAlias[]>>("/aliases/existing");
  return response.data.data;
}

export function useGetExistingAliases() {
  return useQuery({ queryKey: [...aliasesKey, "existing"], queryFn: getExistingAliases });
}

type TSaveAlias = { currentName: string | null; alias: TAlias };

async function saveAlias({ currentName, alias }: TSaveAlias) {
  await (currentName === null ? api.post("/aliases", alias) : api.put(`/aliases/${currentName}`, alias));
}

export function useSaveAlias() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveAlias,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aliasesKey }),
  });
}

async function addAliases(aliases: TAlias[]) {
  for (const alias of aliases) await api.post("/aliases", alias);
}

export function useAddAliases() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addAliases,
    onSettled: () => queryClient.invalidateQueries({ queryKey: aliasesKey }),
  });
}

async function deleteAlias(name: string) {
  await api.delete(`/aliases/${name}`);
}

export function useDeleteAlias() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAlias,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aliasesKey }),
  });
}

async function setAliasShell({ id, isOn }: { id: TAliasShellId; isOn: boolean }) {
  await api.put(`/aliases/shells/${id}`, { isOn });
}

export function useSetAliasShell() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setAliasShell,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aliasesKey }),
  });
}
