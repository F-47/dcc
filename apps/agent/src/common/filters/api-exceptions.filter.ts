import {
  type ArgumentsHost,
  type ExceptionFilter,
  Catch,
  ConflictException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../../../generated/prisma/client.js';

type TPrismaErrorMeta = {
  modelName?: string;
  driverAdapterError?: { cause?: { constraint?: { fields?: string[] } } };
};

@Catch()
export class ApiExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionsFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const exception = this.fromPrismaError(error) ?? error;

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const message = this.messageFrom(exception.getResponse(), exception);

      response.status(statusCode).json({ data: null, statusCode, message });

      return;
    }

    this.logger.error(exception);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ data: null, statusCode: 500, message: 'Internal server error' });
  }

  private fromPrismaError(error: unknown): HttpException | null {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      return null;
    }

    const meta = error.meta as TPrismaErrorMeta | undefined;
    const model = meta?.modelName ?? 'Record';

    switch (error.code) {
      case 'P2002': {
        const fields = meta?.driverAdapterError?.cause?.constraint?.fields;
        const field = fields?.length ? ` with this ${fields.join(', ')}` : '';
        return new ConflictException(`A ${model}${field} already exists`);
      }
      case 'P2025':
        return new NotFoundException(`${model} not found`);
      default:
        return null;
    }
  }

  private messageFrom(
    payload: string | object,
    exception: HttpException,
  ): string | string[] {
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
