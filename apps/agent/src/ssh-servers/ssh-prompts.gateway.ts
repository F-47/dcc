import { SSH_PROMPTS_EVENT } from '@deveye/shared';
import type { OnModuleDestroy } from '@nestjs/common';
import {
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AgentGateway } from '../common/decorators/agent-gateway.decorator.js';
import { SshPromptsService } from './ssh-prompts.service.js';

@AgentGateway()
export class SshPromptsGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  private subscription?: Subscription;

  constructor(private readonly promptsService: SshPromptsService) {}

  afterInit(server: Server): void {
    this.subscription = this.promptsService.prompts$.subscribe((prompts) => {
      server.emit(SSH_PROMPTS_EVENT, prompts);
    });
  }

  handleConnection(client: Socket): void {
    client.emit(SSH_PROMPTS_EVENT, this.promptsService.prompts$.value);
  }

  onModuleDestroy(): void {
    this.subscription?.unsubscribe();
  }
}
