import { useEffect, useState } from "react";
import {
  DEV_SERVER_LOG_EVENTS,
  DEV_SERVER_LOG_LIMIT,
  type TDevServerLog,
  type TDevServerLogsAppended,
  type TSubscribeDevServerLogsPayload,
  type TSubscribeDevServerLogsReply,
} from "@dcc/shared";
import { createAgentSocket } from "./socket";

const FLUSH_INTERVAL_MS = 100;
const SUBSCRIBE_TIMEOUT_MS = 5_000;

export type TLogConnection = "connecting" | "live" | "reconnecting" | "closed";

// History and live lines can overlap or arrive in either order, so seq decides.
function mergeLogs(current: TDevServerLog[], incoming: TDevServerLog[]) {
  const bySeq = new Map([...current, ...incoming].map((log) => [log.seq, log]));

  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-DEV_SERVER_LOG_LIMIT);
}

export function useDevServerLogs(projectId: string, serverId: string) {
  const [logs, setLogs] = useState<TDevServerLog[]>([]);
  const [connection, setConnection] = useState<TLogConnection>("connecting");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = createAgentSocket();
    let queue: TDevServerLog[] = [];
    let flushTimer: number | undefined;
    let isDisposed = false;

    const enqueue = (incoming: TDevServerLog[]) => {
      queue.push(...incoming);

      flushTimer ??= window.setTimeout(() => {
        const batch = queue;
        queue = [];
        flushTimer = undefined;
        setLogs((current) => mergeLogs(current, batch));
      }, FLUSH_INTERVAL_MS);
    };

    const close = (message: string) => {
      setConnection("closed");
      setError(message);
      socket.disconnect();
    };

    const subscribe = async () => {
      const payload: TSubscribeDevServerLogsPayload = { projectId: Number(projectId), serverId };

      try {
        const reply: TSubscribeDevServerLogsReply = await socket
          .timeout(SUBSCRIBE_TIMEOUT_MS)
          .emitWithAck(DEV_SERVER_LOG_EVENTS.subscribe, payload);

        if (isDisposed) return;
        if (!reply.ok) return close(reply.message);

        enqueue(reply.logs);
        setConnection("live");
        setError(null);
      } catch {
        // A dropped connection resubscribes on its own when it reconnects.
        if (!isDisposed && socket.connected) close("The agent didn't send the logs in time.");
      }
    };

    socket.on("connect", () => void subscribe());

    socket.on(DEV_SERVER_LOG_EVENTS.append, (event: TDevServerLogsAppended) => {
      if (event.serverId === serverId) enqueue(event.logs);
    });

    socket.on("connect_error", (connectError) => {
      if (socket.active) setConnection("reconnecting");
      else close(connectError.message);
    });

    socket.on("disconnect", () => {
      if (socket.active) setConnection("reconnecting");
      else if (!isDisposed) setConnection("closed");
    });

    return () => {
      isDisposed = true;
      window.clearTimeout(flushTimer);
      socket.disconnect();
      setLogs([]);
      setConnection("connecting");
      setError(null);
    };
  }, [projectId, serverId]);

  return { logs, connection, error };
}
