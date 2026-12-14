import { io } from "socket.io-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiBaseURL } from "./axios";
import { createAgentSocket } from "./socket";
import { setToken } from "./token-storage";

vi.mock("socket.io-client", () => ({ io: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(io).mockClear();
});

function socketOptions() {
  createAgentSocket();

  const [url, options] = vi.mocked(io).mock.lastCall ?? [];

  return { url, options: options as Parameters<typeof io>[1] & { auth: (setAuth: (data: object) => void) => void } };
}

describe("createAgentSocket", () => {
  it("connects to the agent's host over WebSocket on its own path", () => {
    const { url, options } = socketOptions();

    expect(url).toBe(new URL(apiBaseURL, window.location.origin).origin);
    expect(options).toMatchObject({ path: "/api/socket.io", transports: ["websocket"], forceNew: true });
  });

  it("reads the token on every connect, so a new pairing is used", () => {
    const { options } = socketOptions();
    const setAuth = vi.fn();

    setToken("first");
    options.auth(setAuth);
    setToken("second");
    options.auth(setAuth);

    expect(setAuth.mock.calls).toEqual([[{ token: "first" }], [{ token: "second" }]]);
  });
});
