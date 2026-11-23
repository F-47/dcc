import {
  AGENT_SOCKET_PATH,
  DEV_SERVER_LOG_EVENTS,
  subscribeDevServerLogsSchema,
  type TSubscribeDevServerLogsReply,
} from '@dcc/shared';
import { HttpException, Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service.js';
import { DevServersService } from './dev-servers.service.js';

function logsRoom(serverId: string): string {
  return `dev-server-logs:${serverId}`;
}

@WebSocketGateway({
  path: AGENT_SOCKET_PATH,
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: 10_000,
})
export class DevServersGateway implements OnGatewayInit, OnModuleDestroy {
  private readonly logger = new Logger(DevServersGateway.name);
  private logsSubscription?: Subscription;

  constructor(
    private readonly authService: AuthService,
    private readonly devServersService: DevServersService,
  ) {}

  afterInit(server: Server): void {
    server.use((socket, next) => {
      this.authenticate(socket).then(() => next(), next);
    });

    this.logsSubscription = this.devServersService.logsAppended$.subscribe(
      (event) => {
        server
          .to(logsRoom(event.serverId))
          .emit(DEV_SERVER_LOG_EVENTS.append, event);
      },
    );
  }

  onModuleDestroy(): void {
    this.logsSubscription?.unsubscribe();
  }

  @SubscribeMessage(DEV_SERVER_LOG_EVENTS.subscribe)
  async subscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<TSubscribeDevServerLogsReply> {
    const payload = subscribeDevServerLogsSchema.safeParse(body);

    if (!payload.success) {
      return { ok: false, message: 'Invalid log subscription' };
    }

    const { projectId, serverId } = payload.data;

    try {
      this.devServersService.getLogs(projectId, serverId);
      await client.join(logsRoom(serverId));

      return {
        ok: true,
        logs: this.devServersService.getLogs(projectId, serverId),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        return { ok: false, message: error.message };
      }

      this.logger.error(error);
      return { ok: false, message: "Couldn't load the logs" };
    }
  }

  private async authenticate(socket: Socket): Promise<void> {
    const { token } = socket.handshake.auth as { token?: unknown };

    try {
      (socket.data as { session?: unknown }).session =
        await this.authService.findSession(token);
    } catch (error) {
      if (error instanceof HttpException) throw error;

      this.logger.error(error);
      throw new Error("Couldn't verify the session", { cause: error });
    }
  }
}
