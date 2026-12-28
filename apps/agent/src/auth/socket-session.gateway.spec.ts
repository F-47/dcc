import { Subject } from 'rxjs';
import type { AuthService } from './auth.service.js';
import { SocketSessionGateway } from './socket-session.gateway.js';

const NOW = new Date('2026-01-01T10:00:00Z');

function openSocket(id: string, expiresAt: string) {
  return {
    data: { session: { id, expiresAt: new Date(expiresAt) } },
    disconnect: vi.fn(),
  };
}

describe('SocketSessionGateway', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('disconnects the sockets of an expired session, and stops checking once destroyed', () => {
    const expiring = openSocket('expiring', '2026-01-01T10:00:30Z');
    const valid = openSocket('valid', '2026-01-31T10:00:00Z');
    const sockets = new Map([
      ['a', expiring],
      ['b', valid],
    ]);
    const authService = { sessionEnded$: new Subject<string>() };
    const gateway = new SocketSessionGateway(
      authService as unknown as AuthService,
    );

    gateway.afterInit({
      use: vi.fn(),
      sockets: { sockets },
    } as unknown as Parameters<SocketSessionGateway['afterInit']>[0]);
    expect(expiring.disconnect).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60_000);

    expect(expiring.disconnect).toHaveBeenCalledWith(true);
    expect(valid.disconnect).not.toHaveBeenCalled();

    gateway.onModuleDestroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
