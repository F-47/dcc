import {
  AGENT_SOCKET_PATH,
  TERMINAL_EVENTS,
  terminalAttachSchema,
  terminalInputSchema,
  terminalResizeSchema,
  type TTerminalAttachReply,
} from '@dcc/shared';
import { HttpException, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayInit,
} from '@nestjs/websockets';
import { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service.js';
import { requireSocketSession } from '../auth/socket-auth.js';
import { AgentTerminalsService } from './agent-terminals.service.js';
import { TerminalAlertsService } from './alerts/terminal-alerts.service.js';

function terminalRoom(sessionId: string): string {
  return `terminal:${sessionId}`;
}

@WebSocketGateway({
  path: AGENT_SOCKET_PATH,
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: 10_000,
})
export class AgentTerminalsGateway implements OnGatewayInit, OnModuleDestroy {
  private readonly subscriptions = new Subscription();

  constructor(
    private readonly authService: AuthService,
    private readonly terminalsService: AgentTerminalsService,
    private readonly alertsService: TerminalAlertsService,
  ) {}

  afterInit(server: Server): void {
    requireSocketSession(server, this.authService);

    this.subscriptions.add(
      this.terminalsService.output$.subscribe((event) => {
        server
          .to(terminalRoom(event.sessionId))
          .emit(TERMINAL_EVENTS.output, event);
      }),
    );
    this.subscriptions.add(
      this.terminalsService.exit$.subscribe((event) => {
        server
          .to(terminalRoom(event.sessionId))
          .emit(TERMINAL_EVENTS.exit, event);
      }),
    );
    this.subscriptions.add(
      this.terminalsService.sessions$.subscribe((sessions) => {
        server.emit(TERMINAL_EVENTS.sessions, sessions);
      }),
    );
    this.subscriptions.add(
      this.alertsService.alerts$.subscribe((alert) => {
        server.emit(TERMINAL_EVENTS.alert, alert);
      }),
    );
    this.subscriptions.add(
      this.alertsService.cleared$.subscribe((event) => {
        server.emit(TERMINAL_EVENTS.alertCleared, event);
      }),
    );
  }

  onModuleDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  @SubscribeMessage(TERMINAL_EVENTS.attach)
  async attach(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<TTerminalAttachReply> {
    const payload = terminalAttachSchema.safeParse(body);
    if (!payload.success) return { ok: false, message: 'Invalid terminal' };

    try {
      const attached = await this.terminalsService.attach(
        payload.data.sessionId,
      );
      await client.join(terminalRoom(payload.data.sessionId));

      return { ok: true, ...attached };
    } catch (error) {
      if (error instanceof HttpException) {
        return { ok: false, message: error.message };
      }
      throw error;
    }
  }

  @SubscribeMessage(TERMINAL_EVENTS.input)
  input(@MessageBody() body: unknown): void {
    const payload = terminalInputSchema.safeParse(body);
    if (payload.success) {
      this.terminalsService.write(payload.data.sessionId, payload.data.data);
    }
  }

  @SubscribeMessage(TERMINAL_EVENTS.resize)
  resize(@MessageBody() body: unknown): void {
    const payload = terminalResizeSchema.safeParse(body);
    if (payload.success) this.terminalsService.resize(payload.data);
  }
}
