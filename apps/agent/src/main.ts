import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import fixPath from 'fix-path';
import { AppModule } from './app.module.js';
import { AuthService } from './auth/auth.service.js';
import { openSignedIn, signInUrl } from './auth/sign-in-page.js';
import { LocalSocketAdapter } from './common/local-host/local-socket.adapter.js';
import { IS_APP, IS_BROWSER_APP, IS_DESKTOP } from './config/app-mode.js';
import { tellDesktop } from './desktop/desktop-messages.js';
import { describeStartError, followDesktop } from './desktop/follow-desktop.js';
import { serveWebApp } from './web-app.js';

process.env.NoDefaultCurrentDirectoryInExePath = '1';

// Started from the Linux app menu, DevEye would miss tools that ~/.bashrc adds to PATH, like nvm's Node.
if (IS_DESKTOP) fixPath();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    routeConflictPolicy: {
      duplicate: 'error',
      shadow: IS_BROWSER_APP ? 'off' : 'warn',
    },
    ...(IS_BROWSER_APP && { logger: ['warn', 'error', 'fatal'] }),
  });

  // ConfigService keeps its own copy. Left here, projects opened from DevEye would inherit DevEye's database.
  delete process.env.DATABASE_URL;
  delete process.env.CORS_ORIGINS;
  delete process.env.PORT;
  delete process.env.DEVEYE_DATA_FOLDER;

  app.enableCsrfProtection({
    trustedOrigins: app.get(ConfigService).getOrThrow<string[]>('corsOrigins'),
  });
  app.useSecurityHeaders({
    contentSecurityPolicy: {
      directives: {
        fontSrc: ["'self'", 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        // A mod's frame may only show pages of DevEye, so it can't carry data to a website.
        frameSrc: ["'self'"],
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

    const isOpened = await openSignedIn(url, secret).then(
      () => true,
      () => false,
    );
    console.log(
      `
DevEye is running at ${url}
${isOpened ? 'It should open in your browser now.' : "Couldn't open your browser, so open that address yourself."}

If it asks for a pairing code: ${app.get(AuthService).currentPairingCode} (works once, for 5 minutes)
Press Ctrl+C to stop DevEye.
`,
    );
  }
}

void bootstrap();
