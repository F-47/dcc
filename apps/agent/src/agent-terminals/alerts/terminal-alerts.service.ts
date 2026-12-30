import type {
  TTerminalAlert,
  TTerminalAlertCleared,
  TTerminalSession,
  TTerminalTool,
} from '@deveye/shared';
import {
  Injectable,
  Logger,
  UnauthorizedException,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subject } from 'rxjs';
import { alertEnv, isAlertToken } from './alert-tokens.js';
import { alertLaunchArgs, refreshAlertHooks } from './alert-tools.js';
import { toAlert, type THookEvent } from './hook-events.js';

export type TTerminalCredentials = {
  sessionId?: string;
  token?: string;
};

// Replies xterm sends without a keypress: focus in/out, cursor position, device attributes, status, OSC colors.
const TERMINAL_REPLIES =
  // eslint-disable-next-line no-control-regex -- escape sequences are the input being matched
  /^(?:\x1b\[[IO]|\x1b\[\d+;\d+R|\x1b\[[?>][\d;]*c|\x1b\[\d+n|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\))+$/;

@Injectable()
export class TerminalAlertsService implements OnModuleDestroy {
  private readonly logger = new Logger(TerminalAlertsService.name);
  private readonly alerts = new Map<string, TTerminalAlert>();
  private running = new Set<string>();
  private hostKey: string | null = null;
  readonly alerts$ = new Subject<TTerminalAlert>();
  readonly cleared$ = new Subject<TTerminalAlertCleared>();

  constructor(private readonly config: ConfigService) {}

  onModuleDestroy(): void {
    this.alerts$.complete();
    this.cleared$.complete();
  }

  findAll(): TTerminalAlert[] {
    return [...this.alerts.values()];
  }

  clear(sessionId: string): void {
    if (this.alerts.delete(sessionId)) this.cleared$.next({ sessionId });
  }

  receive(credentials: TTerminalCredentials, hook: THookEvent): void {
    if (!this.isTrusted(credentials)) throw new UnauthorizedException();

    this.publish(credentials.sessionId, hook);
  }

  isTrusted(
    credentials: TTerminalCredentials,
  ): credentials is Required<TTerminalCredentials> {
    const { sessionId, token } = credentials;

    return Boolean(
      sessionId &&
      token &&
      this.hostKey &&
      this.isRunning(sessionId) &&
      isAlertToken(this.hostKey, sessionId, token),
    );
  }

  hostConnected(key: string): void {
    this.hostKey = key;
    void refreshAlertHooks().catch((error: Error) =>
      this.logger.warn(`Couldn't refresh the alert hooks: ${error.message}`),
    );
  }

  hostClosed(): void {
    this.hostKey = null;
    this.sessionsChanged([]);
  }

  sessionsChanged(sessions: TTerminalSession[]): void {
    this.running = new Set(
      sessions.filter(({ isRunning }) => isRunning).map(({ id }) => id),
    );

    for (const sessionId of this.alerts.keys()) {
      if (!this.isRunning(sessionId)) this.clear(sessionId);
    }
  }

  userInput(sessionId: string, data: string): void {
    if (!TERMINAL_REPLIES.test(data)) this.clear(sessionId);
  }

  async launchOptions(
    sessionId: string,
    tool: TTerminalTool,
  ): Promise<{ args: string[]; env: Record<string, string> }> {
    const args = await alertLaunchArgs(tool);
    if (!this.hostKey) throw new Error('The terminal host is not ready.');

    return { args, env: alertEnv(this.hostKey, sessionId, this.port()) };
  }

  private publish(sessionId: string, hook: THookEvent): void {
    const alert = toAlert(sessionId, hook);
    if (!alert || this.alerts.get(sessionId)?.kind === alert.kind) return;

    this.alerts.set(sessionId, alert);
    this.alerts$.next(alert);
  }

  private isRunning(sessionId: string): boolean {
    return this.running.has(sessionId);
  }

  private port(): number {
    return this.config.get<number>('port')!;
  }
}
