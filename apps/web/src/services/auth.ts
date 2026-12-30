import { redirect } from "react-router";
import type { TAuthSession, TPairPayload, TPairResponse, TSignInPayload } from "@deveye/shared";
import { api, describeApiError } from "./api/axios";
import { setToken } from "./api/token-storage";
import type { TApiEnvelope } from "./api/types";

export async function pair(code: string) {
  const payload: TPairPayload = { code };
  const response = await api.post<TApiEnvelope<TPairResponse>>("/auth/pair", payload);
  const result = response.data.data as TPairResponse;
  setToken(result.token);

  return result;
}

export async function signInFromLink() {
  const secret = window.location.hash.match(/^#link=(.+)$/)?.[1];
  if (!secret) return null;

  window.history.replaceState(window.history.state, "", window.location.pathname);

  try {
    const payload: TSignInPayload = { secret };
    const response = await api.post<TApiEnvelope<TPairResponse>>("/auth/link", payload);
    setToken((response.data.data as TPairResponse).token);
  } catch (error) {
    return describeApiError(error, "Couldn't sign in with this link.");
  }

  return redirect("/");
}

export async function me() {
  const response = await api.get<TApiEnvelope<TAuthSession>>("/auth/me");
  return response.data.data as TAuthSession;
}

export async function logout(): Promise<void> {
  return await api.post("/auth/logout");
}
