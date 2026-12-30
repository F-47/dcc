import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { Public } from '../common/decorators/public.decorator.js';
import { CurrentSession } from '../common/decorators/current-session.decorator.js';
import type { AgentSession } from '../../generated/prisma/client.js';
import {
  pairPayloadSchema,
  signInPayloadSchema,
  type TPairPayload,
  type TSignInPayload,
} from '@deveye/shared';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('pair')
  pair(
    @ZodBody(pairPayloadSchema)
    data: TPairPayload,
  ) {
    return this.authService.pair(data);
  }

  @Public()
  @Post('link')
  signIn(
    @ZodBody(signInPayloadSchema)
    data: TSignInPayload,
  ) {
    return this.authService.signIn(data);
  }

  @Get('me')
  me(@CurrentSession() session: AgentSession) {
    return {
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@CurrentSession() session: AgentSession) {
    return this.authService.logout(session.id);
  }
}
