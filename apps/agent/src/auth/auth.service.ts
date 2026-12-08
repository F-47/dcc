import type { TPairPayload } from '@dcc/shared';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { addDays } from 'date-fns';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { AgentSession } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly logger = new Logger(AuthService.name);

  private pairingCode: string | null = null;
  private pairingCodeExpiresAt = 0;
  private pairingAttempts = 0;

  private generatePairingCode() {
    this.pairingCode = randomInt(100000, 1000000).toString();
    this.pairingCodeExpiresAt = Date.now() + 5 * 60 * 1000;
    this.pairingAttempts = 0;

    this.logger.log(`dcc pairing code: ${this.pairingCode}`);
    this.logger.log('Pairing code expires in 5 minutes.');
  }

  onModuleInit() {
    this.generatePairingCode();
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

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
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

    const tokenHash = createHash('sha256').update(token).digest('hex');

    const session = await this.prisma.agentSession.findUnique({
      where: { tokenHash },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid session.');
    }

    if (session.expiresAt <= new Date()) {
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
  }
}
