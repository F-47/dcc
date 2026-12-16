import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TStats } from "@dcc/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const statsKeys = {
  all: ["stats"] as const,
};

async function getStats(fresh = false) {
  const response = await api.get<TApiEnvelope<TStats>>("/stats", { params: fresh ? { fresh: true } : undefined });
  return response.data.data;
}

export function useGetStats() {
  return useQuery({
    queryKey: statsKeys.all,
    queryFn: () => getStats(),
  });
}

export function useRefreshStats() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => getStats(true),
    onSuccess: (stats) => {
      queryClient.setQueryData(statsKeys.all, stats);
    },
  });
}
