import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TGitConnectionCheck } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { useCheckRepositoryAccount } from "@/services/git/git";
import { createRemote, createRepository } from "../git-account.test-data";
import { useConnectionCheck } from "./use-connection-check";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/git/git", () => ({ useCheckRepositoryAccount: vi.fn() }));

const checkConnection = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useCheckRepositoryAccount).mockReturnValue({ mutate: checkConnection, isPending: false } as never);
});

function answerWith(result: Partial<TGitConnectionCheck>) {
  checkConnection.mockImplementation((_payload, options) =>
    options.onSuccess({ isConnected: true, remote: "origin", message: null, ...result }),
  );
}

function runCheck(remoteAuth: "account" | "ssh-key") {
  const { result } = renderHook(() => useConnectionCheck("1"));
  const repository = createRepository({ remotes: [createRemote({ auth: remoteAuth })] });

  act(() => result.current.check(repository, "github.com/bob"));

  return result;
}

describe("useConnectionCheck", () => {
  it("marks the account as verified when it connects", () => {
    answerWith({});

    expect(runCheck("account").current.verifiedKey).toBe("github.com/bob");
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Connection works", description: "Git can push to origin.", type: "success" }),
    );
  });

  it("does not credit the account when another login connected", () => {
    answerWith({});

    expect(runCheck("ssh-key").current.verifiedKey).toBeNull();
  });

  it("shows Git's message when the connection fails", () => {
    answerWith({ isConnected: false, message: "Permission denied" });

    expect(runCheck("account").current.verifiedKey).toBeNull();
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Connection failed", description: "Permission denied", type: "error" }),
    );
  });

  it("explains when the check itself fails", () => {
    checkConnection.mockImplementation((_payload, options) => options.onError({ status: 0, message: "" }));

    runCheck("account");

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Couldn't check the connection", type: "error" }),
    );
  });
});
