import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  TERMINAL_EVENTS,
  TERMINAL_INPUT_MAX,
  type TTerminalAttach,
  type TTerminalAttachReply,
  type TTerminalExit,
  type TTerminalOutput,
} from "@dcc/shared";
import { createAgentSocket } from "../api/socket";

const ATTACH_TIMEOUT_MS = 5_000;

export type TTerminalConnection = "connecting" | "live" | "reconnecting" | "exited" | "closed";

type TStreamHandlers = {
  onReset: (output: string) => void;
  onOutput: (data: string) => void;
  onExit: (exitCode: number) => void;
};

export function useTerminalStream(sessionId: string, handlers: TStreamHandlers) {
  const [connection, setConnection] = useState<TTerminalConnection>("connecting");
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<ReturnType<typeof createAgentSocket> | null>(null);
  const onReset = useEffectEvent((output: string) => handlers.onReset(output));
  const onOutput = useEffectEvent((data: string) => handlers.onOutput(data));
  const onExit = useEffectEvent((exitCode: number) => handlers.onExit(exitCode));

  useEffect(() => {
    const socket = createAgentSocket();
    socketRef.current = socket;
    let isDisposed = false;

    const close = (message: string) => {
      setConnection("closed");
      setError(message);
      socket.disconnect();
    };

    const attach = async () => {
      const payload: TTerminalAttach = { sessionId };

      try {
        const reply: TTerminalAttachReply = await socket
          .timeout(ATTACH_TIMEOUT_MS)
          .emitWithAck(TERMINAL_EVENTS.attach, payload);

        if (isDisposed) return;
        if (!reply.ok) return close(reply.message);

        onReset(reply.output);
        setConnection(reply.session.isRunning ? "live" : "exited");
        setError(null);
      } catch {
        if (!isDisposed && socket.connected) close("The agent didn't answer in time.");
      }
    };

    socket.on("connect", () => void attach());

    socket.on(TERMINAL_EVENTS.output, (event: TTerminalOutput) => {
      if (event.sessionId === sessionId) onOutput(event.data);
    });

    socket.on(TERMINAL_EVENTS.exit, (event: TTerminalExit) => {
      if (event.sessionId !== sessionId) return;
      setConnection("exited");
      onExit(event.exitCode);
    });

    socket.on("connect_error", (connectError) => {
      if (socket.active) setConnection("reconnecting");
      else close(connectError.message);
    });

    socket.on("disconnect", () => {
      if (socket.active) setConnection("reconnecting");
    });

    return () => {
      isDisposed = true;
      socketRef.current = null;
      socket.disconnect();
      setConnection("connecting");
      setError(null);
    };
  }, [sessionId]);

  const sendInput = (data: string) => {
    for (let start = 0; start < data.length; start += TERMINAL_INPUT_MAX) {
      socketRef.current?.emit(TERMINAL_EVENTS.input, {
        sessionId,
        data: data.slice(start, start + TERMINAL_INPUT_MAX),
      });
    }
  };

  const sendResize = (cols: number, rows: number) => {
    socketRef.current?.emit(TERMINAL_EVENTS.resize, { sessionId, cols, rows });
  };

  return { connection, error, sendInput, sendResize };
}
