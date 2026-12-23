import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { LocalSocketAdapter } from './common/local-host/local-socket.adapter.js';
import { serveWebApp } from './web-app.js';

process.env.NoDefaultCurrentDirectoryInExePath = '1';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    routeConflictPolicy: { duplicate: 'error', shadow: 'warn' },
  });

  // ConfigService keeps its own copy. Left here, projects opened from DCC would inherit DCC's database.
  delete process.env.DATABASE_URL;
  delete process.env.CORS_ORIGINS;
  delete process.env.PORT;

  app.enableCsrfProtection({
    trustedOrigins: app.get(ConfigService).getOrThrow<string[]>('corsOrigins'),
  });
  app.useSecurityHeaders({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", 'data:', 'blob:'],
        // The agent has no HTTPS to upgrade to.
        upgradeInsecureRequests: null,
      },
    },
  });
  app.enableCors({
    origin: app.get(ConfigService).getOrThrow<string[]>('corsOrigins'),
  });
  app.useWebSocketAdapter(new LocalSocketAdapter(app));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  serveWebApp(app);

  const port = app.get(ConfigService).getOrThrow<number>('port');
  await app.listen(port, '127.0.0.1');
}

void bootstrap();
