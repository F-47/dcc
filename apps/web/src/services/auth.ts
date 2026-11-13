import type { TAuthSession, TPairPayload, TPairResponse } from "@dcc/shared";
import { api } from "./axios";
import { setToken } from "./token-storage";
import type { TApiEnvelope } from "./types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export async function pair(code: string) {
  const payload: TPairPayload = { code };
  const response = await api.post<TApiEnvelope<TPairResponse>>("/auth/pair", payload);
  const result = response.data.data as TPairResponse;
  setToken(result.token);

  return result;
}

export async function me() {
  const response = await api.get<TApiEnvelope<TAuthSession>>("/auth/me");
  return response.data.data as TAuthSession;
}

export async function logout(): Promise<void> {
  return await api.post("/auth/logout");
}

export function uselogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}
