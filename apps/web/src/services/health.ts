import { useQuery } from "@tanstack/react-query";
import type { TAgentStatus } from "@deveye/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const healthKeys = {
  agent: ["agent", "health"] as const,
};

async function getHealth() {
  const response = await api.get<TApiEnvelope<TAgentStatus>>("/health");
  return response.data.data;
}

export function useGetHealth() {
  return useQuery({
    queryKey: healthKeys.agent,
    queryFn: getHealth,
    refetchInterval: 5000,
    retry: false,
  });
}
