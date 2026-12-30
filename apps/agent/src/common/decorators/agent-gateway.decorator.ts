import { AGENT_SOCKET_PATH } from '@deveye/shared';
import { WebSocketGateway } from '@nestjs/websockets';

// Gateways with the same path share one server, so SocketSessionGateway guards them all.
export const AgentGateway = () =>
  WebSocketGateway({
    path: AGENT_SOCKET_PATH,
    transports: ['websocket'],
    serveClient: false,
    maxHttpBufferSize: 10_000,
  });
