import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TERMINAL_EVENTS, type TTerminalAlert, type TTerminalSession } from "@deveye/shared";
import { createQueryWrapper } from "@/query-test-wrapper";
import { askNotificationPermission } from "@/utils/alerts/terminal-notifications";
import { asAgentSocket, createFakeSocket, type TFakeSocket } from "../api/agent-socket.test-data";
import { api } from "../api/axios";
import { createAgentSocket } from "../api/socket";
import {
  useClearTerminalAlert,
  useGetTerminalAlerts,
  useInstallAlertHooks,
  useLiveTerminals,
  useStartTerminal,
} from "./ai-terminals";

vi.mock("../api/socket", () => ({ createAgentSocket: vi.fn() }));
vi.mock("@/utils/alerts/terminal-notifications", () => ({ askNotificationPermission: vi.fn() }));

const ALERTS_KEY = ["ai", "terminal-alerts"];
const TERMINALS_KEY = ["ai", "terminals"];

const envelope = (data: unknown) => ({ data: { data } }) as never;
const alert = (sessionId: string, kind: TTerminalAlert["kind"] = "done"): TTerminalAlert => ({
  sessionId,
  kind,
  message: null,
});

let socket: TFakeSocket;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  socket = createFakeSocket();
  vi.mocked(createAgentSocket).mockReturnValue(asAgentSocket(socket));
});

describe("useGetTerminalAlerts", () => {
  it("turns the alerts into a lookup by session", async () => {
    vi.spyOn(api, "get").mockResolvedValue(envelope([alert("s1", "waiting"), alert("s2")]));

    const { result } = renderHook(() => useGetTerminalAlerts(), createQueryWrapper());

    await waitFor(() =>
      expect(result.current.data).toEqual(
        new Map([
          ["s1", "waiting"],
          ["s2", "done"],
        ]),
      ),
    );
  });
});

describe("useLiveTerminals", () => {
  function renderLive() {
    const query = createQueryWrapper();
    const onAlert = vi.fn();
    const hook = renderHook(() => useLiveTerminals(onAlert), { wrapper: query.wrapper });

    return { ...query, ...hook, onAlert };
  }

  it("stores the session list the agent pushes", () => {
    const { queryClient } = renderLive();
    const sessions = [{ id: "s1" }] as TTerminalSession[];

    act(() => socket.receive(TERMINAL_EVENTS.sessions, sessions));

    expect(queryClient.getQueryData(TERMINALS_KEY)).toBe(sessions);
  });

  it("replaces a session's earlier alert and reports the new one", () => {
    const { queryClient, onAlert } = renderLive();
    queryClient.setQueryData(ALERTS_KEY, [alert("s1", "waiting"), alert("s2")]);

    act(() => socket.receive(TERMINAL_EVENTS.alert, alert("s1", "done")));

    expect(queryClient.getQueryData(ALERTS_KEY)).toEqual([alert("s2"), alert("s1", "done")]);
    expect(onAlert).toHaveBeenCalledWith(alert("s1", "done"));
  });

  it("drops a cleared alert", () => {
    const { queryClient } = renderLive();
    queryClient.setQueryData(ALERTS_KEY, [alert("s1"), alert("s2")]);

    act(() => socket.receive(TERMINAL_EVENTS.alertCleared, { sessionId: "s1" }));

    expect(queryClient.getQueryData(ALERTS_KEY)).toEqual([alert("s2")]);
  });

  it("reloads everything after connecting, and disconnects on unmount", () => {
    const { queryClient, unmount } = renderLive();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    act(() => socket.receive("connect"));
    unmount();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: TERMINALS_KEY });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ALERTS_KEY });
    expect(socket.disconnect).toHaveBeenCalled();
  });
});

describe("useClearTerminalAlert", () => {
  it("hides the alert at once and tells the agent", async () => {
    const remove = vi.spyOn(api, "delete").mockResolvedValue({});
    const { queryClient, wrapper } = createQueryWrapper();
    queryClient.setQueryData(ALERTS_KEY, [alert("s1"), alert("s2")]);

    const { result } = renderHook(() => useClearTerminalAlert(), { wrapper });
    act(() => result.current("s1"));

    expect(queryClient.getQueryData(ALERTS_KEY)).toEqual([alert("s2")]);
    await waitFor(() => expect(remove).toHaveBeenCalledWith("/ai/terminals/s1/alert"));
  });

  it("sends nothing for a session without an alert", () => {
    const remove = vi.spyOn(api, "delete");
    const { queryClient, wrapper } = createQueryWrapper();
    queryClient.setQueryData(ALERTS_KEY, [alert("s2")]);

    const { result } = renderHook(() => useClearTerminalAlert(), { wrapper });
    act(() => result.current("s1"));

    expect(remove).not.toHaveBeenCalled();
  });
});

describe("useStartTerminal", () => {
  it("asks for notifications and starts the terminal in the project", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue(envelope({ id: "s1" }));
    const { result } = renderHook(() => useStartTerminal(), createQueryWrapper());

    await act(() => result.current.mutateAsync({ projectId: "4", tool: "claude-code" } as never));

    expect(askNotificationPermission).toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith("/projects/4/ai/terminals", { tool: "claude-code" });
  });

  it("starts a terminal in the home folder without a project", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue(envelope({ id: "s1" }));
    const { result } = renderHook(() => useStartTerminal(), createQueryWrapper());

    await act(() => result.current.mutateAsync({ projectId: null, tool: "codex" } as never));

    expect(post).toHaveBeenCalledWith("/ai/terminals", { tool: "codex" });
  });
});

describe("useInstallAlertHooks", () => {
  it("stores the hook status the agent returns", async () => {
    const hooks = { codex: { isOn: true } };
    vi.spyOn(api, "post").mockResolvedValue(envelope(hooks));
    const { queryClient, wrapper } = createQueryWrapper();

    const { result } = renderHook(() => useInstallAlertHooks(), { wrapper });
    await act(() => result.current.mutateAsync(["codex"]));

    expect(queryClient.getQueryData(["ai", "alert-hooks"])).toEqual(hooks);
  });
});
