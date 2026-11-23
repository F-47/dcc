import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { LocalSocketAdapter } from './common/local-host/local-socket.adapter.js';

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
  app.useWebSocketAdapter(new LocalSocketAdapter(app));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  await app.listen(app.get(ConfigService).get<number>('port')!, '127.0.0.1');
}

void bootstrap();
