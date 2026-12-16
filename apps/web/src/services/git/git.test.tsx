import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryWrapper } from "@/query-test-wrapper";
import { api } from "../api/axios";
import { useResetRepositoryAccount, useSelectRepositoryAccount, useSwitchRemoteProtocol } from "./git";

const ACCOUNT_KEY = ["projects", "4", "git", "account"];
const updated = { account: { host: "github.com", username: "bob" } };
const envelope = (data: unknown) => ({ data: { data } }) as never;

beforeEach(() => {
  vi.restoreAllMocks();
});

function renderWithCache<T>(useHook: () => T) {
  const { queryClient, wrapper } = createQueryWrapper();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const { result } = renderHook(useHook, { wrapper });

  return { queryClient, invalidate, result };
}

describe("project Git account changes", () => {
  it("store the agent's answer and mark what depends on it", async () => {
    const put = vi.spyOn(api, "put").mockResolvedValue(envelope(updated));
    const { queryClient, invalidate, result } = renderWithCache(() => useSelectRepositoryAccount("4"));

    await act(() => result.current.mutateAsync({ host: "github.com", username: "bob", replaceExisting: false }));

    expect(put).toHaveBeenCalledWith("/projects/4/git/account", expect.objectContaining({ username: "bob" }));
    expect(queryClient.getQueryData(ACCOUNT_KEY)).toEqual(updated);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["projects"], refetchType: "none" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["git-ssh-keys"] });
  });

  it("store the account after a reset", async () => {
    vi.spyOn(api, "delete").mockResolvedValue(envelope(updated));
    const { queryClient, result } = renderWithCache(() => useResetRepositoryAccount("4"));

    await act(() => result.current.mutateAsync());

    expect(queryClient.getQueryData(ACCOUNT_KEY)).toEqual(updated);
  });

  it("give a remote switch extra time, since SSH signs in first", async () => {
    const put = vi.spyOn(api, "put").mockResolvedValue(envelope(updated));
    const { queryClient, result } = renderWithCache(() => useSwitchRemoteProtocol("4"));

    await act(() => result.current.mutateAsync({ remote: "origin", protocol: "ssh" }));

    expect(put).toHaveBeenCalledWith(
      "/projects/4/git/account/remote",
      { remote: "origin", protocol: "ssh" },
      { timeout: 45_000 },
    );
    expect(queryClient.getQueryData(ACCOUNT_KEY)).toEqual(updated);
  });

  it("leave the cache alone when a change fails", async () => {
    vi.spyOn(api, "put").mockRejectedValue({ status: 500, message: "Locked" });
    const { queryClient, invalidate, result } = renderWithCache(() => useSelectRepositoryAccount("4"));
    queryClient.setQueryData(ACCOUNT_KEY, { account: null });

    await act(() =>
      result.current.mutateAsync({ host: "github.com", username: "bob", replaceExisting: false }).catch(() => {}),
    );

    expect(queryClient.getQueryData(ACCOUNT_KEY)).toEqual({ account: null });
    expect(invalidate).not.toHaveBeenCalled();
  });
});
