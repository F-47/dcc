import type { TSshPrompt } from '@deveye/shared';
import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { BehaviorSubject, type Subscription } from 'rxjs';
import { z } from 'zod';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import {
  TerminalAlertsService,
  type TTerminalCredentials,
} from '../agent-terminals/alerts/terminal-alerts.service.js';

const execFileAsync = promisify(execFile);
const ASKPASS_MODULE = new URL('./ssh-askpass.process.js', import.meta.url);

// One-time codes and anything else a server asks are never remembered.
const REUSABLE_SECRET =
  /^(?:Enter passphrase for key .*|.*'s password|\([^)]*\) Password): ?$/;

export const sshQuestionSchema = z.strictObject({
  text: z.string().min(1).max(4_000),
  kind: z.enum(['secret', 'confirm']),
});

export type TSshQuestion = z.infer<typeof sshQuestionSchema>;

type TWaitingPrompt = {
  prompt: TSshPrompt;
  sessionId: string;
  serverId: number;
  settle: (answer: string | null) => void;
};

@Injectable()
export class SshPromptsService implements OnModuleDestroy {
  private readonly waiting = new Map<string, TWaitingPrompt>();
  private readonly secrets = new Map<number, Map<string, string>>();
  private readonly askedBySession = new Map<string, Set<string>>();
  private readonly sessionsSubscription: Subscription;
  readonly prompts$ = new BehaviorSubject<TSshPrompt[]>([]);

  constructor(
    private readonly terminalsService: AgentTerminalsService,
    private readonly alertsService: TerminalAlertsService,
    private readonly config: ConfigService,
  ) {
    this.sessionsSubscription = terminalsService.sessions$.subscribe(() =>
      this.dropEndedSessions(),
    );
  }

  onModuleDestroy(): void {
    this.sessionsSubscription.unsubscribe();
    for (const { settle } of this.waiting.values()) settle(null);
    this.prompts$.complete();
  }

  async launchEnv(): Promise<Record<string, string>> {
    if (!(await marksServerQuestions())) return {};

    const port = this.config.get<number>('port');

    return {
      SSH_ASKPASS: process.execPath,
      SSH_ASKPASS_REQUIRE: 'force',
      NODE_OPTIONS: `--import=${ASKPASS_MODULE.href}`,
      DEVEYE_SSH_PROMPT_URL: `http://127.0.0.1:${port}/api/ssh-prompts`,
    };
  }

  async ask(
    credentials: TTerminalCredentials,
    { text, kind }: TSshQuestion,
  ): Promise<{ answer: string }> {
    const session = this.findRunningSession(credentials);
    const asked = this.askedBySession.get(session.id) ?? new Set();
    const isRetry = asked.has(text);
    this.askedBySession.set(session.id, asked.add(text));

    if (isRetry) this.secrets.get(session.serverId)?.delete(text);
    const remembered = this.secrets.get(session.serverId)?.get(text);
    if (remembered !== undefined) return { answer: remembered };

    const id = randomUUID();
    const answer = await new Promise<string | null>((settle) => {
      this.waiting.set(id, {
        prompt: { id, serverName: session.serverName, text, kind, isRetry },
        sessionId: session.id,
        serverId: session.serverId,
        settle,
      });
      this.publish();
    });
    if (answer === null) throw new NotFoundException('Nobody answered.');

    return { answer };
  }

  answer(id: string, answer: string): void {
    const { prompt, serverId } = this.findWaiting(id);

    if (prompt.kind === 'secret' && REUSABLE_SECRET.test(prompt.text)) {
      const secrets = this.secrets.get(serverId) ?? new Map<string, string>();
      this.secrets.set(serverId, secrets.set(prompt.text, answer));
    }

    this.settle(id, answer);
  }

  cancel(id: string): void {
    const { sessionId } = this.findWaiting(id);

    this.settle(id, null);
    // Without an answer ssh would ask the same thing again.
    this.terminalsService.remove(sessionId);
  }

  forget(serverId: number): void {
    this.secrets.delete(serverId);
  }

  private findRunningSession(credentials: TTerminalCredentials) {
    const session = this.terminalsService
      .findAll()
      .find(({ id }) => id === credentials.sessionId);
    if (
      !this.alertsService.isTrusted(credentials) ||
      session?.serverId === undefined
    ) {
      throw new UnauthorizedException();
    }

    const { id, serverId, serverName = '' } = session;
    return { id, serverId, serverName };
  }

  private findWaiting(id: string): TWaitingPrompt {
    const waiting = this.waiting.get(id);
    if (!waiting) {
      throw new NotFoundException('SSH is no longer waiting for this answer.');
    }

    return waiting;
  }

  private settle(id: string, answer: string | null): void {
    this.waiting.get(id)?.settle(answer);
    this.waiting.delete(id);
    this.publish();
  }

  private dropEndedSessions(): void {
    const running = new Set(
      this.terminalsService
        .findAll()
        .filter(({ isRunning }) => isRunning)
        .map(({ id }) => id),
    );

    for (const sessionId of this.askedBySession.keys()) {
      if (!running.has(sessionId)) this.askedBySession.delete(sessionId);
    }
    for (const [id, { sessionId }] of this.waiting) {
      if (!running.has(sessionId)) this.settle(id, null);
    }
  }

  private publish(): void {
    this.prompts$.next([...this.waiting.values()].map(({ prompt }) => prompt));
  }
}

// Before OpenSSH 8.5 a question holds only the server's own text, which Node could read as an option
// such as --eval. ssh then asks in the terminal instead.
async function marksServerQuestions(): Promise<boolean> {
  const { stderr } = await execFileAsync('ssh', ['-V'], {
    windowsHide: true,
    timeout: 5_000,
  });
  const [, major, minor] = /^OpenSSH_\D*(\d+)\.(\d+)/.exec(stderr) ?? [];

  return Number(major) > 8 || (Number(major) === 8 && Number(minor) >= 5);
}
