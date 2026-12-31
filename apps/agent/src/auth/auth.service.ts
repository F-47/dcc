import type { TPairPayload, TSignInPayload } from '@deveye/shared';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { addDays } from 'date-fns/addDays';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { Subject } from 'rxjs';
import type { AgentSession } from '../../generated/prisma/client.js';
import { IS_APP, IS_DESKTOP } from '../config/app-mode.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const SIGN_IN_LINK_TTL_MS = 60_000;

const hashOf = (secret: string) =>
  createHash('sha256').update(secret).digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly logger = new Logger(AuthService.name);

  readonly sessionEnded$ = new Subject<string>();

  private pairingCode: string | null = null;
  private pairingCodeExpiresAt = 0;
  private pairingAttempts = 0;
  private signInLink: { hash: string; expiresAt: number } | null = null;

  // The installed app signs in again on every start, so a stolen token dies with the agent.
  private readonly sessionsValidFrom = IS_APP ? new Date() : new Date(0);

  get currentPairingCode(): string | null {
    return this.pairingCode;
  }

  private generatePairingCode() {
    this.pairingCode = randomInt(100000, 1000000).toString();
    this.pairingCodeExpiresAt = Date.now() + 5 * 60 * 1000;
    this.pairingAttempts = 0;

    this.logger.log(`DevEye pairing code: ${this.pairingCode}`);
    this.logger.log('Pairing code expires in 5 minutes.');
  }

  onModuleInit() {
    // The desktop app signs in by itself, and other programs may be able to read its log file.
    if (!IS_DESKTOP) this.generatePairingCode();
  }

  async pair(payload: TPairPayload) {
    if (!this.pairingCode || Date.now() > this.pairingCodeExpiresAt) {
      throw new UnauthorizedException(
        'Pairing code expired. Restart the agent to generate a new one.',
      );
    }

    this.pairingAttempts++;

    if (this.pairingAttempts > 5) {
      this.pairingCode = null;
      throw new UnauthorizedException(
        'Too many pairing attempts. Restart the agent.',
      );
    }

    if (payload.code !== this.pairingCode) {
      throw new UnauthorizedException('Invalid pairing code.');
    }

    this.pairingCode = null;

    return this.createSession();
  }

  createSignInSecret(): string {
    const secret = randomBytes(32).toString('hex');
    this.signInLink = {
      hash: hashOf(secret),
      expiresAt: Date.now() + SIGN_IN_LINK_TTL_MS,
    };

    return secret;
  }

  async signIn({ secret }: TSignInPayload) {
    const link = this.signInLink;

    if (!link || Date.now() > link.expiresAt || hashOf(secret) !== link.hash) {
      throw new UnauthorizedException(
        'This sign-in link expired or was already used.',
      );
    }

    this.signInLink = null;

    return this.createSession();
  }

  private async createSession() {
    const token = randomBytes(32).toString('hex');
    const tokenHash = hashOf(token);
    const expiresAt = addDays(new Date(), 30);

    await this.prisma.agentSession.create({
      data: { tokenHash, expiresAt },
    });

    return {
      token,
      expiresAt,
    };
  }

  async findSession(token: unknown): Promise<AgentSession> {
    if (typeof token !== 'string' || !token) {
      throw new UnauthorizedException('Authentication required.');
    }

    const tokenHash = hashOf(token);

    const session = await this.prisma.agentSession.findUnique({
      where: { tokenHash },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid session.');
    }

    if (
      session.expiresAt <= new Date() ||
      session.createdAt < this.sessionsValidFrom
    ) {
      await this.prisma.agentSession.deleteMany({
        where: { id: session.id },
      });

      throw new UnauthorizedException('Session expired.');
    }

    return session;
  }

  async logout(sessionId: string) {
    await this.prisma.agentSession.deleteMany({
      where: { id: sessionId },
    });
    this.sessionEnded$.next(sessionId);
  }
}
