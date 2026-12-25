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

async function saveSshServer(data: TSshServerPayload) {
  const response = await api.post<TApiEnvelope<TSshServer>>("/ssh-servers", data);
  return response.data.data;
}

export function useSaveSshServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveSshServer,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sshServersKey }),
  });
}
