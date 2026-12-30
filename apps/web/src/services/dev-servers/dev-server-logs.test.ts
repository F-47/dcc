import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEV_SERVER_LOG_EVENTS, DEV_SERVER_LOG_LIMIT, type TDevServerLog } from "@deveye/shared";
import { asAgentSocket, createFakeSocket, type TFakeSocket } from "../api/agent-socket.test-data";
import { createAgentSocket } from "../api/socket";
import { useDevServerLogs } from "./dev-server-logs";

vi.mock("../api/socket", () => ({ createAgentSocket: vi.fn() }));

let socket: TFakeSocket;

const log = (seq: number): TDevServerLog => ({ seq, stream: "stdout", text: `line ${seq}`, timestamp: "" });
const seqs = (logs: TDevServerLog[]) => logs.map((entry) => entry.seq);

beforeEach(() => {
  vi.useFakeTimers();
  socket = createFakeSocket();
  vi.mocked(createAgentSocket).mockReturnValue(asAgentSocket(socket));
});

afterEach(() => {
  vi.useRealTimers();
});

async function subscribeWith(reply: unknown) {
  socket.emitWithAck.mockResolvedValue(reply);
  const hook = renderHook(() => useDevServerLogs("srv"));

  await act(async () => socket.receive("connect"));

  return hook.result;
}

function flush() {
  act(() => vi.advanceTimersByTime(100));
}

describe("useDevServerLogs", () => {
  it("subscribes and shows the history in one batch", async () => {
    const result = await subscribeWith({ ok: true, logs: [log(1), log(2)] });

    expect(socket.emitWithAck).toHaveBeenCalledWith(DEV_SERVER_LOG_EVENTS.subscribe, { serverId: "srv" });
    expect(result.current.connection).toBe("live");
    expect(result.current.logs).toEqual([]);

    flush();

    expect(seqs(result.current.logs)).toEqual([1, 2]);
  });

  it("merges live lines with the history by sequence, without duplicates", async () => {
    const result = await subscribeWith({ ok: true, logs: [log(2), log(3)] });

    act(() => {
      socket.receive(DEV_SERVER_LOG_EVENTS.append, { serverId: "srv", logs: [log(3), log(4), log(1)] });
      socket.receive(DEV_SERVER_LOG_EVENTS.append, { serverId: "other", logs: [log(99)] });
    });
    flush();

    expect(seqs(result.current.logs)).toEqual([1, 2, 3, 4]);
  });

  it("keeps only the newest lines", async () => {
    const many = Array.from({ length: DEV_SERVER_LOG_LIMIT + 10 }, (_, index) => log(index));
    const result = await subscribeWith({ ok: true, logs: many });

    flush();

    expect(result.current.logs).toHaveLength(DEV_SERVER_LOG_LIMIT);
    expect(result.current.logs[0].seq).toBe(10);
  });

  it("closes with the agent's reason when subscribing is refused", async () => {
    const result = await subscribeWith({ ok: false, message: "Server not found" });

    expect(result.current).toMatchObject({ connection: "closed", error: "Server not found" });
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it("shows reconnecting on a dropped connection, and closed once it stops retrying", async () => {
    const result = await subscribeWith({ ok: true, logs: [] });

    act(() => socket.receive("disconnect"));
    expect(result.current.connection).toBe("reconnecting");

    socket.active = false;
    act(() => socket.receive("disconnect"));
    expect(result.current.connection).toBe("closed");
  });

  it("stops the pending batch and disconnects on unmount", async () => {
    socket.emitWithAck.mockResolvedValue({ ok: true, logs: [log(1)] });
    const { unmount } = renderHook(() => useDevServerLogs("srv"));
    await act(async () => socket.receive("connect"));

    unmount();

    expect(socket.disconnect).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
