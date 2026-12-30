import { useEffect, useState } from "react";
import {
  DEV_SERVER_LOG_EVENTS,
  DEV_SERVER_LOG_LIMIT,
  type TDevServerLog,
  type TDevServerLogsAppended,
  type TSubscribeDevServerLogsReply,
} from "@deveye/shared";
import { openAgentStream } from "../api/agent-stream";

const FLUSH_INTERVAL_MS = 100;

export type TLogConnection = "connecting" | "live" | "reconnecting" | "closed";

// History and live lines can overlap or arrive in either order, so seq decides.
function mergeLogs(current: TDevServerLog[], incoming: TDevServerLog[]) {
  const bySeq = new Map([...current, ...incoming].map((log) => [log.seq, log]));

  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-DEV_SERVER_LOG_LIMIT);
}

export function useDevServerLogs(serverId: string) {
  const [logs, setLogs] = useState<TDevServerLog[]>([]);
  const [connection, setConnection] = useState<TLogConnection>("connecting");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let queue: TDevServerLog[] = [];
    let flushTimer: number | undefined;

    const enqueue = (incoming: TDevServerLog[]) => {
      queue.push(...incoming);

      flushTimer ??= window.setTimeout(() => {
        const batch = queue;
        queue = [];
        flushTimer = undefined;
        setLogs((current) => mergeLogs(current, batch));
      }, FLUSH_INTERVAL_MS);
    };

    const { socket, dispose } = openAgentStream<TSubscribeDevServerLogsReply>({
      event: DEV_SERVER_LOG_EVENTS.subscribe,
      payload: { serverId },
      timeoutMessage: "The agent didn't send the logs in time.",
      onReady: (reply) => {
        enqueue(reply.logs);
        setConnection("live");
        setError(null);
      },
      onReconnecting: () => setConnection("reconnecting"),
      onClosed: (message) => {
        setConnection("closed");
        if (message) setError(message);
      },
    });

    socket.on(DEV_SERVER_LOG_EVENTS.append, (event: TDevServerLogsAppended) => {
      if (event.serverId === serverId) enqueue(event.logs);
    });

    return () => {
      dispose();
      window.clearTimeout(flushTimer);
      setLogs([]);
      setConnection("connecting");
      setError(null);
    };
  }, [serverId]);

  return { logs, connection, error };
}
