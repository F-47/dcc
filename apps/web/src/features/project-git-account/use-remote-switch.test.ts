import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { useSwitchRemoteProtocol } from "@/services/git/git";
import { useRemoteSwitch } from "./use-remote-switch";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/git/git", () => ({ useSwitchRemoteProtocol: vi.fn() }));

const switchRemote = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSwitchRemoteProtocol).mockReturnValue({ mutate: switchRemote, isPending: false } as never);
});

function switchTo(protocol: "ssh" | "https") {
  const { result } = renderHook(() => useRemoteSwitch("1"));

  act(() => result.current.switchTo("origin", protocol));
}

describe("useRemoteSwitch", () => {
  it("sends the remote and protocol", () => {
    switchTo("ssh");

    expect(switchRemote).toHaveBeenCalledWith({ remote: "origin", protocol: "ssh" }, expect.anything());
  });

  it("names the account from the answer", () => {
    switchRemote.mockImplementation((_payload, options) => options.onSuccess({ account: { username: "bob" } }));

    switchTo("ssh");

    expect(toast.add).toHaveBeenCalledWith({
      title: "origin now uses SSH",
      description: "Git signs in with the SSH key of bob.",
      type: "success",
    });
  });

  it("describes a switch back to HTTPS", () => {
    switchRemote.mockImplementation((_payload, options) => options.onSuccess({ account: { username: "bob" } }));

    switchTo("https");

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "origin now uses HTTPS",
        description: "Git signs in with the login of bob.",
      }),
    );
  });

  it("explains a failed switch", () => {
    switchRemote.mockImplementation((_payload, options) => options.onError({ status: 500, message: "" }));

    switchTo("ssh");

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Couldn't switch origin", type: "error" }),
    );
  });
});
