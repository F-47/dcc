import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  TERMINAL_EVENTS,
  TERMINAL_INPUT_MAX,
  type TTerminalAttachReply,
  type TTerminalExit,
  type TTerminalOutput,
} from "@deveye/shared";
import { openAgentStream } from "../api/agent-stream";
import type { createAgentSocket } from "../api/socket";

type TTerminalConnection = "connecting" | "live" | "reconnecting" | "exited" | "closed";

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
    const { socket, dispose } = openAgentStream<TTerminalAttachReply>({
      event: TERMINAL_EVENTS.attach,
      payload: { sessionId },
      timeoutMessage: "The agent didn't answer in time.",
      onReady: (reply) => {
        onReset(reply.output);
        setConnection(reply.session.isRunning ? "live" : "exited");
        setError(null);
      },
      onReconnecting: () => setConnection("reconnecting"),
      onClosed: (message) => {
        setConnection("closed");
        if (message) setError(message);
      },
    });
    socketRef.current = socket;

    socket.on(TERMINAL_EVENTS.output, (event: TTerminalOutput) => {
      if (event.sessionId === sessionId) onOutput(event.data);
    });

    socket.on(TERMINAL_EVENTS.exit, (event: TTerminalExit) => {
      if (event.sessionId !== sessionId) return;
      setConnection("exited");
      onExit(event.exitCode);
    });

    return () => {
      socketRef.current = null;
      dispose();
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
