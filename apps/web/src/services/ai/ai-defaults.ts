import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TAiChoice, TAiDefaults, TAiTask, TAiToolId, TSubagentModelOption } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const defaultsKey = ["ai", "defaults"] as const;

async function getAiDefaults() {
  const response = await api.get<TApiEnvelope<TAiDefaults>>("/ai/defaults");
  return response.data.data;
}

export function useGetAiDefaults() {
  return useQuery({ queryKey: defaultsKey, queryFn: getAiDefaults });
}

type TSetAiDefault = { task: TAiTask; choice: TAiChoice | null };

async function setAiDefault({ task, choice }: TSetAiDefault) {
  const url = `/ai/defaults/${task}`;
  const response = await (choice
    ? api.put<TApiEnvelope<TAiDefaults>>(url, choice)
    : api.delete<TApiEnvelope<TAiDefaults>>(url));
  return response.data.data;
}

export function useSetAiDefault() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setAiDefault,
    onSuccess: (defaults) => queryClient.setQueryData(defaultsKey, defaults),
  });
}

async function getAiModels(tool: TAiToolId) {
  const response = await api.get<TApiEnvelope<TSubagentModelOption[]>>(`/ai/tools/${tool}/models`);
  return response.data.data;
}

export function useGetAiModels(tool: TAiToolId) {
  return useQuery({
    queryKey: ["ai", "tools", tool, "models"],
    queryFn: () => getAiModels(tool),
    staleTime: 10 * 60_000,
  });
}
