import { AGENT_SOCKET_PATH, UI_CONFIG_EVENT } from '@dcc/shared';
import type { OnModuleDestroy } from '@nestjs/common';
import {
  WebSocketGateway,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service.js';
import { requireSocketSession } from '../auth/socket-auth.js';
import { UiConfigService } from './ui-config.service.js';

@WebSocketGateway({
  path: AGENT_SOCKET_PATH,
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: 10_000,
})
export class UiConfigGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  private subscription?: Subscription;

  constructor(
    private readonly authService: AuthService,
    private readonly uiConfigService: UiConfigService,
  ) {}

  afterInit(server: Server): void {
    requireSocketSession(server, this.authService);

    this.subscription = this.uiConfigService.state$.subscribe((state) => {
      server.emit(UI_CONFIG_EVENT, state);
    });
  }

  handleConnection(client: Socket): void {
    client.emit(UI_CONFIG_EVENT, this.uiConfigService.state$.value);
  }

  onModuleDestroy(): void {
    this.subscription?.unsubscribe();
  }
}
