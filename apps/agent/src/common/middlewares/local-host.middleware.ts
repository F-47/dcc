import {
  ForbiddenException,
  Injectable,
  type NestMiddleware,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IncomingMessage, ServerResponse } from 'node:http';

const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1', '[::1]'];

@Injectable()
export class LocalHostMiddleware implements NestMiddleware {
  private readonly allowedHosts: Set<string>;

  constructor(config: ConfigService) {
    const port = config.get<number>('port');

    this.allowedHosts = new Set(
      LOCAL_HOSTNAMES.map((hostname) => `${hostname}:${port}`),
    );
  }

  use(request: IncomingMessage, _response: ServerResponse, next: () => void) {
    const host = request.headers.host?.toLowerCase() ?? '';

    if (!this.allowedHosts.has(host)) {
      throw new ForbiddenException('Requests must target the local agent.');
    }

    next();
  }
}
