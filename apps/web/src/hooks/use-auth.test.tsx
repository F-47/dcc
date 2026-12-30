import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryWrapper } from "@/query-test-wrapper";
import { getToken, setToken } from "@/services/api/token-storage";
import { me } from "@/services/auth";
import { useAuth } from "./use-auth";

vi.mock("@/services/auth", () => ({ me: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

function renderAuth() {
  return renderHook(() => useAuth(), createQueryWrapper()).result;
}

describe("useAuth", () => {
  it("is unauthenticated without a token and never asks the agent", () => {
    expect(renderAuth().current.status).toBe("unauthenticated");
    expect(me).not.toHaveBeenCalled();
  });

  it("connects, then signs in with a valid token", async () => {
    setToken("abc");
    vi.mocked(me).mockResolvedValue({} as never);

    const auth = renderAuth();

    expect(auth.current.status).toBe("connecting");
    await waitFor(() => expect(auth.current.status).toBe("authenticated"));
  });

  it("forgets a token the agent rejects", async () => {
    setToken("expired");
    vi.mocked(me).mockRejectedValue({ status: 401, message: "Unauthorized" });

    const auth = renderAuth();

    await waitFor(() => expect(auth.current.status).toBe("unauthenticated"));
    expect(getToken()).toBeNull();
  });

  it("is offline when the agent cannot be reached, keeping the token", async () => {
    setToken("abc");
    vi.mocked(me).mockRejectedValue({ status: 0, message: "Can't reach the DevEye agent." });

    const auth = renderAuth();

    await waitFor(() => expect(auth.current.status).toBe("offline"));
    expect(getToken()).toBe("abc");
  });

  it("reports other failures as errors", async () => {
    setToken("abc");
    vi.mocked(me).mockRejectedValue({ status: 500, message: "Boom" });

    const auth = renderAuth();

    await waitFor(() => expect(auth.current.status).toBe("error"));
  });
});
