import { useQuery } from "@tanstack/react-query";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export type TAgentStatus = {
  status: "ok";
  uptime: number;
  timestamp: string;
};

export async function getHealth() {
  const response = await api.get<TApiEnvelope<TAgentStatus>>("/health");
  return response.data;
}

export function useGetHealth() {
  return useQuery({
    queryKey: ["agent", "health"],
    queryFn: getHealth,
    refetchInterval: 5000,
    retry: false,
  });
}
