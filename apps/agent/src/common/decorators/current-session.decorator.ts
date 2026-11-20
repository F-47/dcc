import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AgentSession } from '../../../generated/prisma/client.js';
import type { TAuthenticatedRequest } from '../../guards/auth.guard.js';

export const CurrentSession = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AgentSession => {
    const request = ctx.switchToHttp().getRequest<TAuthenticatedRequest>();

    return request.session;
  },
);
