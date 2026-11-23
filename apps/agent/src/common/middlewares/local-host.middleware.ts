import {
  ForbiddenException,
  Injectable,
  type NestMiddleware,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getLocalHosts } from '../utils/local-host.utils.js';

@Injectable()
export class LocalHostMiddleware implements NestMiddleware {
  private readonly allowedHosts: Set<string>;

  constructor(config: ConfigService) {
    this.allowedHosts = getLocalHosts(config.get<number>('port'));
  }

  use(request: IncomingMessage, _response: ServerResponse, next: () => void) {
    const host = request.headers.host?.toLowerCase() ?? '';

    if (!this.allowedHosts.has(host)) {
      throw new ForbiddenException('Requests must target the local agent.');
    }

    next();
  }
}
