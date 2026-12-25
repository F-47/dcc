import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TSshServer, TSshServerPayload } from "@dcc/shared";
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
