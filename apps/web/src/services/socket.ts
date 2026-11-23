import { io } from "socket.io-client";
import { AGENT_SOCKET_PATH } from "@dcc/shared";
import { apiBaseURL } from "./axios";
import { getToken } from "./token-storage";

export function createAgentSocket() {
  return io(new URL(apiBaseURL, window.location.origin).origin, {
    path: AGENT_SOCKET_PATH,
    transports: ["websocket"],
    forceNew: true,
    auth: (setAuth) => setAuth({ token: getToken() }),
  });
}
