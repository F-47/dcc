import { io } from "socket.io-client";
import { AGENT_SOCKET_PATH } from "@deveye/shared";
import { getToken } from "./token-storage";

export function createAgentSocket() {
  return io(window.location.origin, {
    path: AGENT_SOCKET_PATH,
    transports: ["websocket"],
    forceNew: true,
    auth: (setAuth) => setAuth({ token: getToken() }),
  });
}
