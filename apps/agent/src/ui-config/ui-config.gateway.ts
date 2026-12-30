import { UI_CONFIG_EVENT } from '@deveye/shared';
import type { OnModuleDestroy } from '@nestjs/common';
import {
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AgentGateway } from '../common/decorators/agent-gateway.decorator.js';
import { UiConfigService } from './ui-config.service.js';

@AgentGateway()
export class UiConfigGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  private subscription?: Subscription;

  constructor(private readonly uiConfigService: UiConfigService) {}

  afterInit(server: Server): void {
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
