import { HttpException, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { OnGatewayInit } from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import type { AgentSession } from '../../generated/prisma/client.js';
import { AgentGateway } from '../common/decorators/agent-gateway.decorator.js';
import { AuthService } from './auth.service.js';

const EXPIRY_CHECK_MS = 60_000;

type TSessionData = { session: AgentSession };
type TSessionServer = Server<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  TSessionData
>;
type TSessionSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  TSessionData
>;

@AgentGateway()
export class SocketSessionGateway implements OnGatewayInit, OnModuleDestroy {
  private readonly logger = new Logger(SocketSessionGateway.name);
  private subscription?: Subscription;
  private expiryTimer?: NodeJS.Timeout;

  constructor(private readonly authService: AuthService) {}

  afterInit(server: TSessionServer): void {
    server.use((socket, next) => {
      this.authenticate(socket).then(() => next(), next);
    });

    // The token is only checked when a socket connects, so a session that ends has to close its open ones.
    this.subscription = this.authService.sessionEnded$.subscribe((id) =>
      disconnectWhere(server, (session) => session.id === id),
    );
    // Not one timer per session: a session lasts 30 days, and Node's timers only reach about 24.
    this.expiryTimer = setInterval(() => {
      const now = new Date();
      disconnectWhere(server, (session) => session.expiresAt <= now);
    }, EXPIRY_CHECK_MS);
  }

  onModuleDestroy(): void {
    this.subscription?.unsubscribe();
    clearInterval(this.expiryTimer);
  }

  private async authenticate(socket: TSessionSocket): Promise<void> {
    const { token } = socket.handshake.auth as { token?: unknown };

    try {
      socket.data.session = await this.authService.findSession(token);
    } catch (error) {
      if (error instanceof HttpException) throw error;

      this.logger.error(error);
      throw new Error("Couldn't verify the session", { cause: error });
    }
  }
}

function disconnectWhere(
  server: TSessionServer,
  hasEnded: (session: AgentSession) => boolean,
): void {
  for (const socket of server.sockets.sockets.values()) {
    if (hasEnded(socket.data.session)) socket.disconnect(true);
  }
}
