import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let code: string;
  const create = vi.fn<PrismaService['agentSession']['create']>();

  beforeEach(() => {
    create.mockReset();
    const prisma = { agentSession: { create } };
    service = new AuthService(prisma as unknown as PrismaService);
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));

    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    try {
      service.onModuleInit();
      const message: unknown = log.mock.calls[0]?.[0];
      code = /^DevEye pairing code: (\d{6})$/.exec(String(message))?.[1] ?? '';
      expect(code).toMatch(/^\d{6}$/);
    } finally {
      log.mockRestore();
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('locks pairing after five incorrect attempts even with the correct code', async () => {
    const wrongCode = code === '100000' ? '100001' : '100000';

    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(service.pair({ code: wrongCode })).rejects.toThrow(
        'Invalid pairing code.',
      );
    }
    await expect(service.pair({ code })).rejects.toThrow(
      'Too many pairing attempts.',
    );
    await expect(service.pair({ code })).rejects.toThrow(
      'Pairing code expired.',
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a correct pairing code after five minutes', async () => {
    vi.setSystemTime(new Date('2026-01-01T10:05:00.001Z'));

    await expect(service.pair({ code })).rejects.toThrow(
      'Pairing code expired.',
    );
    expect(create).not.toHaveBeenCalled();
  });
});
