import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import fixPath from 'fix-path';
import { AppModule } from './app.module.js';
import { AuthService } from './auth/auth.service.js';
import { openSignedIn, signInUrl } from './auth/sign-in-page.js';
import { LocalSocketAdapter } from './common/local-host/local-socket.adapter.js';
import { IS_APP, IS_DESKTOP } from './config/app-mode.js';
import { tellDesktop } from './desktop/desktop-messages.js';
import { describeStartError, followDesktop } from './desktop/follow-desktop.js';
import { moveOldFolders } from './move-from-dcc/move-folders.js';
import { moveOldProjects } from './move-from-dcc/move-projects.js';
import { serveWebApp } from './web-app.js';

process.env.NoDefaultCurrentDirectoryInExePath = '1';

// Started from the Linux app menu, DevEye would miss tools that ~/.bashrc adds to PATH, like nvm's Node.
if (IS_DESKTOP) fixPath();

async function bootstrap() {
  try {
    await moveOldFolders();
  } catch (error) {
    if (IS_DESKTOP) tellDesktop({ error: (error as Error).message });
    throw error;
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    routeConflictPolicy: { duplicate: 'error', shadow: 'warn' },
  });

  // ConfigService keeps its own copy. Left here, projects opened from DevEye would inherit DevEye's database.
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

  await moveOldProjects(app);

  const port = app.get(ConfigService).getOrThrow<number>('port');
  try {
    await app.listen(port, '127.0.0.1');
  } catch (error) {
    if (IS_DESKTOP) tellDesktop({ error: describeStartError(error, port) });
    throw error;
  }

  if (IS_APP) {
    // Not "localhost", which another program could answer on IPv6.
    const url = `http://127.0.0.1:${port}`;
    const secret = app.get(AuthService).createSignInSecret();

    if (IS_DESKTOP) {
      followDesktop(app);
      tellDesktop({ url: signInUrl(url, secret) });
      return;
    }

    await openSignedIn(url, secret).catch(() => {
      Logger.warn(`Couldn't open the browser. Open ${url} yourself.`);
    });
  }
}

void bootstrap();
