import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { useResetRepositoryAccount } from "@/services/git/git";
import { createRepository } from "../git-account.test-data";
import { useAccountReset } from "./use-account-reset";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/git/git", () => ({ useResetRepositoryAccount: vi.fn() }));

const resetAccount = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useResetRepositoryAccount).mockReturnValue({ mutate: resetAccount, isPending: false } as never);
});

function reset() {
  const { result } = renderHook(() => useAccountReset("1"));

  act(() => result.current.reset());
}

describe("useAccountReset", () => {
  it("says the project is back on the global default", () => {
    resetAccount.mockImplementation((_payload, options) => options.onSuccess(createRepository()));

    reset();

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ description: "This project now uses the global default." }),
    );
  });

  it("says the project's own settings came back", () => {
    resetAccount.mockImplementation((_payload, options) => options.onSuccess(createRepository({ isLocal: true })));

    reset();

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ description: "This project's own Git settings were put back." }),
    );
  });

  it("explains a failed reset", () => {
    resetAccount.mockImplementation((_payload, options) => options.onError({ status: 500, message: "Busy" }));

    reset();

    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ description: "Busy", type: "error" }));
  });
});
