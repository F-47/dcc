import type { TAuthSession, TPairPayload, TPairResponse } from "@dcc/shared";
import { api } from "./api/axios";
import { setToken } from "./api/token-storage";
import type { TApiEnvelope } from "./api/types";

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
