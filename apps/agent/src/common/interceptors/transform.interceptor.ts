import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  StreamableFile,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { map, Observable } from 'rxjs';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  T | { data: T; statusCode: number; message: string }
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<T | { data: T; statusCode: number; message: string }> {
    if (context.getType() !== 'http') return next.handle();

    const response = context.switchToHttp().getResponse<Response>();

    return next
      .handle()
      .pipe(
        map((data) =>
          data instanceof StreamableFile
            ? data
            : { data, statusCode: response.statusCode, message: 'Success' },
        ),
      );
  }
}
