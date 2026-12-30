import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TERMINAL_EVENTS, TERMINAL_INPUT_MAX, type TTerminalSession } from "@deveye/shared";
import { asAgentSocket, createFakeSocket, type TFakeSocket } from "../api/agent-socket.test-data";
import { createAgentSocket } from "../api/socket";
import { useTerminalStream } from "./ai-terminal-stream";

vi.mock("../api/socket", () => ({ createAgentSocket: vi.fn() }));

let socket: TFakeSocket;
const handlers = { onReset: vi.fn(), onOutput: vi.fn(), onExit: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  socket = createFakeSocket();
  vi.mocked(createAgentSocket).mockReturnValue(asAgentSocket(socket));
});

function attachReply(isRunning = true) {
  return { ok: true, session: { isRunning } as TTerminalSession, output: "$ ready" };
}

async function connect() {
  await act(async () => socket.receive("connect"));
}

function renderStream(sessionId = "s1") {
  return renderHook(({ id }) => useTerminalStream(id, handlers), { initialProps: { id: sessionId } });
}

describe("useTerminalStream", () => {
  it("attaches on connect and replays the output so far", async () => {
    socket.emitWithAck.mockResolvedValue(attachReply());
    const { result } = renderStream();

    expect(result.current.connection).toBe("connecting");
    await connect();

    expect(socket.emitWithAck).toHaveBeenCalledWith(TERMINAL_EVENTS.attach, { sessionId: "s1" });
    expect(handlers.onReset).toHaveBeenCalledWith("$ ready");
    expect(result.current.connection).toBe("live");
  });

  it("shows a session that already ended as exited", async () => {
    socket.emitWithAck.mockResolvedValue(attachReply(false));
    const { result } = renderStream();

    await connect();

    expect(result.current.connection).toBe("exited");
  });

  it("closes with the agent's reason when attaching is refused", async () => {
    socket.emitWithAck.mockResolvedValue({ ok: false, message: "Session not found" });
    const { result } = renderStream();

    await connect();

    expect(result.current).toMatchObject({ connection: "closed", error: "Session not found" });
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it("closes when the agent does not answer in time", async () => {
    socket.emitWithAck.mockRejectedValue(new Error("timeout"));
    const { result } = renderStream();

    await connect();

    expect(result.current).toMatchObject({ connection: "closed", error: "The agent didn't answer in time." });
  });

  it("waits for the reconnect when the answer was lost to a dropped connection", async () => {
    socket.emitWithAck.mockRejectedValue(new Error("disconnected"));
    socket.connected = false;
    const { result } = renderStream();

    await connect();

    expect(result.current.connection).toBe("connecting");
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it("passes on output and the exit of its own session only", async () => {
    const { result } = renderStream();

    act(() => {
      socket.receive(TERMINAL_EVENTS.output, { sessionId: "other", data: "nope" });
      socket.receive(TERMINAL_EVENTS.output, { sessionId: "s1", data: "hi" });
      socket.receive(TERMINAL_EVENTS.exit, { sessionId: "other", exitCode: 1 });
    });

    expect(handlers.onOutput.mock.calls).toEqual([["hi"]]);
    expect(handlers.onExit).not.toHaveBeenCalled();

    act(() => socket.receive(TERMINAL_EVENTS.exit, { sessionId: "s1", exitCode: 0 }));

    expect(handlers.onExit).toHaveBeenCalledWith(0);
    expect(result.current.connection).toBe("exited");
  });

  it("shows reconnecting while the socket retries, and closes once it gives up", () => {
    const { result } = renderStream();

    act(() => socket.receive("connect_error", new Error("refused")));
    expect(result.current.connection).toBe("reconnecting");

    socket.active = false;
    act(() => socket.receive("connect_error", new Error("Unauthorized")));
    expect(result.current).toMatchObject({ connection: "closed", error: "Unauthorized" });
  });

  it("closes when the agent ends the connection, such as after signing out", () => {
    const { result } = renderStream();

    socket.active = false;
    act(() => socket.receive("disconnect"));

    expect(result.current.connection).toBe("closed");
  });

  it("splits long input into chunks the agent accepts", () => {
    const { result } = renderStream();
    const pasted = "x".repeat(TERMINAL_INPUT_MAX + 5);

    result.current.sendInput(pasted);

    expect(socket.emit.mock.calls).toEqual([
      [TERMINAL_EVENTS.input, { sessionId: "s1", data: "x".repeat(TERMINAL_INPUT_MAX) }],
      [TERMINAL_EVENTS.input, { sessionId: "s1", data: "xxxxx" }],
    ]);
  });

  it("sends the new size", () => {
    const { result } = renderStream();

    result.current.sendResize(120, 40);

    expect(socket.emit).toHaveBeenCalledWith(TERMINAL_EVENTS.resize, { sessionId: "s1", cols: 120, rows: 40 });
  });

  it("disconnects on unmount and ignores a reply that comes later", async () => {
    let reply: (value: unknown) => void = () => {};
    socket.emitWithAck.mockReturnValue(new Promise((resolve) => (reply = resolve)));
    const { unmount } = renderStream();

    await connect();
    unmount();
    await act(async () => reply(attachReply()));

    expect(socket.disconnect).toHaveBeenCalled();
    expect(handlers.onReset).not.toHaveBeenCalled();
  });

  it("opens a new socket for another session", () => {
    const { rerender } = renderStream("s1");
    const first = socket;
    socket = createFakeSocket();
    vi.mocked(createAgentSocket).mockReturnValue(asAgentSocket(socket));

    rerender({ id: "s2" });

    expect(first.disconnect).toHaveBeenCalled();
    expect(createAgentSocket).toHaveBeenCalledTimes(2);
  });
});
