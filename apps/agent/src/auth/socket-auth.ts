import { HttpException, Logger } from '@nestjs/common';
import type { Server, Socket } from 'socket.io';
import type { AuthService } from './auth.service.js';

const logger = new Logger('SocketAuth');

async function authenticate(
  socket: Socket,
  authService: AuthService,
): Promise<void> {
  const { token } = socket.handshake.auth as { token?: unknown };

  try {
    (socket.data as { session?: unknown }).session =
      await authService.findSession(token);
  } catch (error) {
    if (error instanceof HttpException) throw error;

    logger.error(error);
    throw new Error("Couldn't verify the session", { cause: error });
  }
}

export function requireSocketSession(
  server: Server,
  authService: AuthService,
): void {
  server.use((socket, next) => {
    authenticate(socket, authService).then(() => next(), next);
  });
}
