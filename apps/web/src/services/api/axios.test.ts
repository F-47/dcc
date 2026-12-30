import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, describeApiError } from "./axios";
import { setToken } from "./token-storage";

const adapter = vi.fn();
const originalAdapter = api.defaults.adapter;

function respondWith(status: number, data: unknown) {
  adapter.mockImplementation(async (config: InternalAxiosRequestConfig) => {
    const response = { status, data, headers: {}, config, statusText: "" } as AxiosResponse;
    if (status >= 400) throw new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, response);
    return response;
  });
}

function failWith(code: string) {
  adapter.mockImplementation(async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError("Network", code, config);
  });
}

function sentHeaders() {
  const [config] = adapter.mock.lastCall as [InternalAxiosRequestConfig];
  return config.headers;
}

beforeEach(() => {
  localStorage.clear();
  adapter.mockReset();
  api.defaults.adapter = adapter;
});

afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

describe("api requests", () => {
  it("send the saved token", async () => {
    setToken("abc");
    respondWith(200, {});

    await api.get("/projects");

    expect(sentHeaders().Authorization).toBe("Bearer abc");
  });

  it("send no token before pairing", async () => {
    respondWith(200, {});

    await api.get("/projects");

    expect(sentHeaders().Authorization).toBeUndefined();
  });

  it("never send a token to the pairing endpoint", async () => {
    setToken("old");
    respondWith(200, {});

    await api.post("/auth/pair", { code: "123456" });

    expect(sentHeaders().Authorization).toBeUndefined();
  });
});

describe("api errors", () => {
  it("carry the agent's status and message", async () => {
    respondWith(404, { message: "Project not found" });

    await expect(api.get("/projects/9")).rejects.toEqual({ status: 404, message: "Project not found" });
  });

  it("say when the agent cannot be reached", async () => {
    failWith("ERR_NETWORK");

    await expect(api.get("/projects")).rejects.toEqual({ status: 0, message: "Can't reach the DevEye agent." });
  });

  it("say when the agent is too slow", async () => {
    failWith("ECONNABORTED");

    await expect(api.get("/projects")).rejects.toEqual({
      status: 0,
      message: "The agent took too long to respond.",
    });
  });
});

describe("describeApiError", () => {
  it("uses the message", () => {
    expect(describeApiError({ message: "Disk full" }, "fallback")).toBe("Disk full");
  });

  it("joins validation messages", () => {
    expect(describeApiError({ message: ["Name is required", "Path is required"] }, "fallback")).toBe(
      "Name is required · Path is required",
    );
  });

  it.each([null, undefined, {}, { message: "  " }, { message: [] }, { message: 42 }])("falls back for %j", (error) => {
    expect(describeApiError(error, "fallback")).toBe("fallback");
  });
});
