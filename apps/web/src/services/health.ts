import { useQuery } from "@tanstack/react-query";
import type { TAgentStatus } from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getHealth() {
  const response = await api.get<TApiEnvelope<TAgentStatus>>("/health");
  return response.data.data;
}

export function useGetHealth() {
  return useQuery({
    queryKey: ["agent", "health"],
    queryFn: getHealth,
    refetchInterval: 5000,
    retry: false,
  });
}
