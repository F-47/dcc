import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { getToken } from "./token-storage";

export const apiBaseURL = import.meta.env.VITE_API_URL ?? "/api";

export const api = axios.create({
  baseURL: apiBaseURL,
  timeout: 15_000,
});

export type ApiError = {
  status: number;
  message: string | string[];
};

type TApiErrorBody = { message?: string | string[] };

function attachToken(config: InternalAxiosRequestConfig) {
  if (config.url?.endsWith("/auth/pair")) {
    return config;
  }

  const token = getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
}

function normalizeError(error: AxiosError<TApiErrorBody>): Promise<never> {
  const fallback = error.code === "ECONNABORTED" ? "The agent took too long to respond." : "Can't reach the dcc agent.";

  const apiError: ApiError = {
    status: error.response?.status ?? 0,
    message: error.response?.data?.message || fallback,
  };

  return Promise.reject(apiError);
}

api.interceptors.request.use(attachToken);
api.interceptors.response.use(undefined, normalizeError);

export function describeApiError(error: unknown, fallback: string): string {
  const { message } = (error ?? {}) as { message?: unknown };

  if (Array.isArray(message)) {
    return message.join(" · ") || fallback;
  }

  return typeof message === "string" && message.trim() ? message : fallback;
}
