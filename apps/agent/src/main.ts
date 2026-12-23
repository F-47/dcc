import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { LocalSocketAdapter } from './common/local-host/local-socket.adapter.js';

process.env.NoDefaultCurrentDirectoryInExePath = '1';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    routeConflictPolicy: { duplicate: 'error', shadow: 'warn' },
  });

  // ConfigService keeps its own copy. Left here, projects opened from DCC would inherit DCC's database.
  delete process.env.DATABASE_URL;
  delete process.env.CORS_ORIGINS;
  delete process.env.PORT;

  app.enableCsrfProtection({
    trustedOrigins: app.get(ConfigService).getOrThrow<string[]>('corsOrigins'),
  });
  app.useSecurityHeaders();
  app.enableCors({
    origin: app.get(ConfigService).getOrThrow<string[]>('corsOrigins'),
  });
  app.useWebSocketAdapter(new LocalSocketAdapter(app));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  await app.listen(
    app.get(ConfigService).getOrThrow<number>('port'),
    '127.0.0.1',
  );
}

void bootstrap();
