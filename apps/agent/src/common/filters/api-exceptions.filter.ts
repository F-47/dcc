import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ApiExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();
      const message = this.messageFrom(payload, exception);

      const errorCode =
        (exception as HttpException & { errorCode?: string }).errorCode ??
        (typeof payload === 'object' && payload !== null && 'errorCode' in payload
          ? (payload as { errorCode?: string }).errorCode
          : undefined);

      response.status(statusCode).json({
        data: null,
        statusCode,
        message,
        ...(errorCode && { errorCode }),
      });

      return;
    }

    this.logger.error(exception);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ data: null, statusCode: 500, message: 'Internal server error' });
  }

  private messageFrom(payload: string | object, exception: HttpException): string | string[] {
    if (typeof payload === 'string') {
      return payload;
    }

    const { message } = payload as { message?: unknown };
    if (Array.isArray(message) && message.length > 0) {
      const messages = message.map((entry) => String(entry));
      return messages.length === 1 ? messages[0] : messages;
    }
    if (typeof message === 'string' && message.trim()) {
      return message;
    }

    return exception.message;
  }
}
