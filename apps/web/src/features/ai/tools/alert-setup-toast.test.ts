import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TAlertHooks, TAlertHookStatus } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { alertSetupToast } from "./alert-setup-toast";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));

const status = (setupNote: string | null): TAlertHookStatus => ({ isOn: true, setupNote, limitation: null });

function hooksWith(notes: Partial<Record<keyof TAlertHooks, string>>): TAlertHooks {
  return {
    "claude-code": status(notes["claude-code"] ?? null),
    opencode: status(notes.opencode ?? null),
    codex: status(notes.codex ?? null),
    antigravity: status(notes.antigravity ?? null),
  };
}

beforeEach(() => {
  vi.mocked(toast.add).mockClear();
});

describe("alertSetupToast", () => {
  it("names the tools", () => {
    alertSetupToast(["claude-code", "codex"]).onSuccess(hooksWith({}));

    expect(toast.add).toHaveBeenCalledWith({
      title: "Alerts set up for Claude Code, Codex",
      description: undefined,
      type: "success",
    });
  });

  it("adds the setup notes of those tools only", () => {
    const hooks = hooksWith({ codex: "Restart Codex.", opencode: "Not this one." });

    alertSetupToast(["claude-code", "codex"]).onSuccess(hooks);

    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ description: "Restart Codex." }));
  });

  it("explains a failure", () => {
    alertSetupToast(["codex"]).onError({ status: 500, message: "Config is read-only" });

    expect(toast.add).toHaveBeenCalledWith({
      title: "Couldn't set up alerts",
      description: "Config is read-only",
      type: "error",
    });
  });
});
