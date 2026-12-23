import type { INestApplicationContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { IncomingMessage } from 'node:http';
import type { ServerOptions } from 'socket.io';
import { getLocalHosts } from './local-hosts.js';

// Sockets skip Express, so CORS and LocalHostMiddleware never see them.
export class LocalSocketAdapter extends IoAdapter {
  private readonly allowedHosts: Set<string>;
  private readonly allowedOrigins: Set<string>;

  constructor(app: INestApplicationContext) {
    super(app);

    const config = app.get(ConfigService);

    this.allowedHosts = getLocalHosts(config.getOrThrow<number>('port'));
    this.allowedOrigins = new Set([
      ...config.getOrThrow<string[]>('corsOrigins'),
      ...[...this.allowedHosts].map((host) => `http://${host}`),
    ]);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, {
      ...options,
      allowRequest: (request, callback) => {
        callback(null, this.isAllowed(request));
      },
    } as ServerOptions);
  }

  private isAllowed({ headers }: IncomingMessage): boolean {
    return (
      this.allowedHosts.has(headers.host?.toLowerCase() ?? '') &&
      this.allowedOrigins.has(headers.origin ?? '')
    );
  }
}
