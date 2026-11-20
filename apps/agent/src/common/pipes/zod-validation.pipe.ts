import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import type { z } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: z.ZodType) {}

  async transform(value: unknown) {
    const result = await this.schema.safeParseAsync(value);

    if (!result.success) {
      const errors = result.error.issues.map(
        (issue) =>
          (issue.path.length ? `${issue.path.join('.')}: ` : '') +
          issue.message,
      );
      throw new BadRequestException({
        message: errors,
      });
    }

    return result.data;
  }
}
