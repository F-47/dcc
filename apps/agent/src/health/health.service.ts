import type { TAgentStatus } from '@deveye/shared';
import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  getStatus(): TAgentStatus {
    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
