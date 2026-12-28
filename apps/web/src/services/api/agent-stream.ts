import { createAgentSocket } from "./socket";

const REPLY_TIMEOUT_MS = 5_000;

type TReply = { ok: true } | { ok: false; message: string };

type TAgentStream<T extends TReply> = {
  event: string;
  payload: object;
  timeoutMessage: string;
  // Runs after every connect, so also after a dropped connection came back.
  onReady: (reply: Extract<T, { ok: true }>) => void;
  onReconnecting: () => void;
  // Without a message when the agent ended the connection, such as after signing out.
  onClosed: (message?: string) => void;
};

export function openAgentStream<T extends TReply>({
  event,
  payload,
  timeoutMessage,
  onReady,
  onReconnecting,
  onClosed,
}: TAgentStream<T>) {
  const socket = createAgentSocket();
  let isDisposed = false;

  const close = (message: string) => {
    onClosed(message);
    socket.disconnect();
  };

  const subscribe = async () => {
    try {
      const reply: T = await socket.timeout(REPLY_TIMEOUT_MS).emitWithAck(event, payload);

      if (isDisposed) return;
      if (reply.ok) onReady(reply as Extract<T, { ok: true }>);
      else close(reply.message);
    } catch {
      // A dropped connection subscribes again on its own when it reconnects.
      if (!isDisposed && socket.connected) close(timeoutMessage);
    }
  };

  socket.on("connect", () => void subscribe());

  socket.on("connect_error", (error) => {
    if (socket.active) onReconnecting();
    else close(error.message);
  });

  socket.on("disconnect", () => {
    if (socket.active) onReconnecting();
    else if (!isDisposed) onClosed();
  });

  return {
    socket,
    dispose: () => {
      isDisposed = true;
      socket.disconnect();
    },
  };
}
