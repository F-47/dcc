import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TSshConfigHost, TSshServer, TSshServerPayload, TTerminalSession } from "@deveye/shared";
import { useRefreshTerminals } from "./ai/ai-terminals";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const sshServersKey = ["ssh-servers"] as const;

async function getSshServers() {
  const response = await api.get<TApiEnvelope<TSshServer[]>>("/ssh-servers");
  return response.data.data;
}

export function useGetSshServers() {
  return useQuery({ queryKey: sshServersKey, queryFn: getSshServers });
}

async function getSshConfigHosts() {
  const response = await api.get<TApiEnvelope<string[]>>("/ssh-servers/config-hosts");
  return response.data.data;
}

export function useGetSshConfigHosts() {
  return useQuery({ queryKey: [...sshServersKey, "config-hosts"], queryFn: getSshConfigHosts });
}

async function readSshConfigHost(host: string) {
  const response = await api.get<TApiEnvelope<TSshConfigHost>>(`/ssh-servers/config-hosts/${encodeURIComponent(host)}`);
  return response.data.data;
}

export function useReadSshConfigHost() {
  return useMutation({ mutationFn: readSshConfigHost });
}

type TSaveSshServer = { id: number | null; data: TSshServerPayload };

async function saveSshServer({ id, data }: TSaveSshServer) {
  const response = await (id === null
    ? api.post<TApiEnvelope<TSshServer>>("/ssh-servers", data)
    : api.put<TApiEnvelope<TSshServer>>(`/ssh-servers/${id}`, data));
  return response.data.data;
}

export function useSaveSshServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveSshServer,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sshServersKey }),
  });
}

async function deleteSshServer(id: number) {
  await api.delete(`/ssh-servers/${id}`);
}

export function useDeleteSshServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSshServer,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sshServersKey }),
  });
}

async function connectSshServer(id: number) {
  const response = await api.post<TApiEnvelope<TTerminalSession>>(`/ssh-servers/${id}/connect`);
  return response.data.data;
}

export function useConnectSshServer() {
  const refreshTerminals = useRefreshTerminals();

  return useMutation({ mutationFn: connectSshServer, onSuccess: () => refreshTerminals() });
}
