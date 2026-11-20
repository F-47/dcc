import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    routeConflictPolicy: { duplicate: 'error', shadow: 'warn' },
  });
  app.enableCsrfProtection({
    trustedOrigins: app.get(ConfigService).get<string[]>('corsOrigins'),
  });
  app.useSecurityHeaders();
  app.enableCors({
    origin: app.get(ConfigService).get<string[]>('corsOrigins'),
  });
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  await app.listen(app.get(ConfigService).get<number>('port')!, '127.0.0.1');
}

void bootstrap();
