import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useNavigate } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TERMINAL_SNAP_POINTS, useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useClearTerminalAlert, useGetTerminalAlerts } from "@/services/ai/ai-terminals";
import { TerminalDrawerProvider } from "./terminal-drawer-provider";

vi.mock("@/services/ai/ai-terminals", () => ({ useGetTerminalAlerts: vi.fn(), useClearTerminalAlert: vi.fn() }));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={["/projects"]}>
      <TerminalDrawerProvider>{children}</TerminalDrawerProvider>
    </MemoryRouter>
  );
}

function renderDrawer() {
  return renderHook(() => ({ drawer: useTerminalDrawer(), navigate: useNavigate() }), { wrapper });
}

beforeEach(() => {
  document.title = "DevEye";
  vi.mocked(useGetTerminalAlerts).mockReturnValue({ data: undefined } as never);
  vi.mocked(useClearTerminalAlert).mockReturnValue(vi.fn());
});

describe("useTerminalDrawer", () => {
  it("fails loudly outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useTerminalDrawer())).toThrow(/within a TerminalDrawerProvider/);
  });
});

describe("TerminalDrawerProvider", () => {
  it("starts lowered", () => {
    const { drawer } = renderDrawer().result.current;

    expect(drawer.snapPoint).toBe(TERMINAL_SNAP_POINTS.lowered);
    expect(drawer.isOpen).toBe(false);
  });

  it("toggles between lowered and full", () => {
    const { result } = renderDrawer();

    act(() => result.current.drawer.toggle());
    expect(result.current.drawer.snapPoint).toBe(TERMINAL_SNAP_POINTS.full);

    act(() => result.current.drawer.toggle());
    expect(result.current.drawer.isOpen).toBe(false);
  });

  it("shows a session full height", () => {
    const { result } = renderDrawer();

    act(() => result.current.drawer.show("session-1"));

    expect(result.current.drawer.selectedId).toBe("session-1");
    expect(result.current.drawer.snapPoint).toBe(TERMINAL_SNAP_POINTS.full);
  });

  it("drops to half height when the page changes, so the page shows", () => {
    const { result } = renderDrawer();

    act(() => result.current.drawer.show("session-1"));
    act(() => void result.current.navigate("/todos"));

    expect(result.current.drawer.snapPoint).toBe(TERMINAL_SNAP_POINTS.half);
  });

  it("stays lowered when the page changes", () => {
    const { result } = renderDrawer();

    act(() => void result.current.navigate("/todos"));

    expect(result.current.drawer.snapPoint).toBe(TERMINAL_SNAP_POINTS.lowered);
  });

  it("counts alerts in the tab title and removes the count on unmount", () => {
    const alerts = new Map([
      ["a", "done"],
      ["b", "waiting"],
    ]);
    vi.mocked(useGetTerminalAlerts).mockReturnValue({ data: alerts } as never);

    const { unmount } = renderDrawer();

    expect(document.title).toBe("(2) DevEye");

    unmount();

    expect(document.title).toBe("DevEye");
  });
});
