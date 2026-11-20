import {
  Injectable,
  UnauthorizedException,
  type ExecutionContext,
  type CanActivate,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator.js';
import type { AgentSession } from '../../generated/prisma/client.js';

export type TAuthenticatedRequest = {
  headers: {
    authorization?: string;
  };
  session: AgentSession;
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<TAuthenticatedRequest>();

    const authorization = request.headers.authorization;

    const [scheme, token] = authorization?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !token) {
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
      await this.prisma.agentSession.delete({
        where: { id: session.id },
      });

      throw new UnauthorizedException('Session expired.');
    }

    request.session = session;

    return true;
  }
}
