import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  it('passes parsed query values and defaults to the handler', async () => {
    const pipe = new ZodValidationPipe(
      z.object({ limit: z.coerce.number(), offset: z.number().default(0) }),
    );

    await expect(pipe.transform({ limit: '10' })).resolves.toEqual({
      limit: 10,
      offset: 0,
    });
  });

  it('reports nested field paths and root-level errors together', async () => {
    const pipe = new ZodValidationPipe(
      z.strictObject({ entries: z.array(z.object({ count: z.number() })) }),
    );

    const result = pipe.transform({ entries: [{ count: 'two' }], extra: true });

    await expect(result).rejects.toBeInstanceOf(BadRequestException);
    await expect(result).rejects.toMatchObject({
      response: {
        message: [
          expect.stringMatching(/^entries\.0\.count: /),
          expect.stringContaining('extra'),
        ],
      },
    });
  });
});
