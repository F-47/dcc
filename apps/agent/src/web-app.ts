import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_FOLDER = fileURLToPath(new URL('../../../web/dist', import.meta.url));

export function serveWebApp(app: NestExpressApplication): void {
  const page = join(WEB_FOLDER, 'index.html');
  if (!existsSync(page)) return;

  app.useStaticAssets(WEB_FOLDER);
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (/^\/(api|assets)(\/|$)/.test(request.path)) return next();

    response.sendFile(page);
  });
}
