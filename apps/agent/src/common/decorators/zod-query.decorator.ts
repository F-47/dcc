import { Query } from '@nestjs/common';
import type { z } from 'zod';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe.js';

export function ZodQuery(schema: z.ZodType) {
  return Query(new ZodValidationPipe(schema));
}
