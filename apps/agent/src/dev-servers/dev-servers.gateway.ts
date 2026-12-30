import {
  DEV_SERVER_LOG_EVENTS,
  subscribeDevServerLogsSchema,
  type TSubscribeDevServerLogsReply,
} from '@deveye/shared';
import { HttpException, Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AgentGateway } from '../common/decorators/agent-gateway.decorator.js';
import { DevServersService } from './dev-servers.service.js';

function logsRoom(serverId: string): string {
  return `dev-server-logs:${serverId}`;
}

@AgentGateway()
export class DevServersGateway implements OnGatewayInit, OnModuleDestroy {
  private readonly logger = new Logger(DevServersGateway.name);
  private logsSubscription?: Subscription;

  constructor(private readonly devServersService: DevServersService) {}

  afterInit(server: Server): void {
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

    const { serverId } = payload.data;

    try {
      this.devServersService.getLogs(serverId);
      await client.join(logsRoom(serverId));

      return {
        ok: true,
        logs: this.devServersService.getLogs(serverId),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        return { ok: false, message: error.message };
      }

      this.logger.error(error);
      return { ok: false, message: "Couldn't load the logs" };
    }
  }
}
