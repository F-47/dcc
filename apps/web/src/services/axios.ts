import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { clearToken, getToken } from "./token-storage";

const apiBaseURL = import.meta.env.VITE_API_URL ?? "/api";

export const api = axios.create({
  baseURL: apiBaseURL,
  timeout: 15_000,
});

export type ApiError = {
  status: number;
  message: string | string[];
  errorCode?: string;
};

function toApiError(status: number, message: string | string[], errorCode?: string): ApiError {
  return { status, message, errorCode };
}

export function extractMessage(data: unknown, fallback: string): string | string[] {
  if (typeof data === "string" && data.trim()) {
    return data;
  }
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message: unknown }).message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
    if (Array.isArray(message) && message.length) {
      return message.map((entry) => String(entry));
    }
    if (message && typeof message === "object" && "message" in message) {
      const nested = (message as { message: unknown }).message;
      if (typeof nested === "string" && nested.trim()) {
        return nested;
      }
    }
  }
  return fallback;
}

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

async function normalizeError(error: AxiosError): Promise<never> {
  const status = error.response?.status ?? error.status ?? 0;

  const message = extractMessage(
    error.response?.data,
    error.code === "ECONNABORTED" ? "The agent took too long to respond." : "Can't reach the DDC agent.",
  );

  const data = error.response?.data as { errorCode?: string } | undefined;

  return Promise.reject(toApiError(status, message, data?.errorCode));
}

function withInterceptors(client: AxiosInstance): AxiosInstance {
  client.interceptors.request.use(attachToken);
  client.interceptors.response.use(undefined, normalizeError);
  return client;
}

withInterceptors(api);

export function describeApiError(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
    if (Array.isArray(message) && message.length) {
      return message.map((entry) => String(entry)).join(" · ");
    }
  }
  return fallback;
}
