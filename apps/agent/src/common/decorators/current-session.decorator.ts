import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AgentSession } from '../../../generated/prisma/client.js';
import { TAuthenticatedRequest } from '../../guards/auth.guard.js';

export const CurrentSession = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AgentSession => {
    const request = ctx.switchToHttp().getRequest<TAuthenticatedRequest>();

    return request.session;
  },
);
