import {
  Injectable,
  UnauthorizedException,
  type ExecutionContext,
  type CanActivate,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../auth/auth.service.js';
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
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    // Sockets are authenticated once, when they connect.
    if (context.getType() === 'ws') {
      const { data } = context
        .switchToWs()
        .getClient<{ data?: { session?: AgentSession } }>();

      return Boolean(data?.session);
    }

    const request = context.switchToHttp().getRequest<TAuthenticatedRequest>();

    const authorization = request.headers.authorization;

    const [scheme, token] = authorization?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Authentication required.');
    }

    request.session = await this.authService.findSession(token);

    return true;
  }
}
