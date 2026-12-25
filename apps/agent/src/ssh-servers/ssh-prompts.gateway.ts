import { AGENT_SOCKET_PATH, SSH_PROMPTS_EVENT } from '@dcc/shared';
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
import { SshPromptsService } from './ssh-prompts.service.js';

@WebSocketGateway({
  path: AGENT_SOCKET_PATH,
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: 10_000,
})
export class SshPromptsGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  private subscription?: Subscription;

  constructor(
    private readonly authService: AuthService,
    private readonly promptsService: SshPromptsService,
  ) {}

  afterInit(server: Server): void {
    requireSocketSession(server, this.authService);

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
