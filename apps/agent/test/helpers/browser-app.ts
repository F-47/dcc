import { Logger, type ModuleMetadata } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { AuthGuard } from '../../src/auth/auth.guard.js';
import { AuthModule } from '../../src/auth/auth.module.js';
import { TransformInterceptor } from '../../src/common/interceptors/transform.interceptor.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from './integration-app.js';

const WEB_FOLDER = resolve(import.meta.dirname, '../../../web');

export async function createBrowserApp(
  imports: NonNullable<ModuleMetadata['imports']>,
) {
  let testApp: TIntegrationApp | undefined;
  let web: PreviewServer | undefined;
  let browser: Browser | undefined;
  const close = async () => {
    await browser?.close();
    await web?.close();
    await testApp?.close();
  };

  try {
    const started = await startAgent(imports);
    testApp = started.testApp;
    web = await serveWeb(started.port);
    browser = await chromium.launch({
      headless: true,
      ...(process.env.DEVEYE_BROWSER_CHANNEL
        ? { channel: process.env.DEVEYE_BROWSER_CHANNEL }
        : {}),
    });
    const page = await browser.newPage({
      baseURL: `http://127.0.0.1:${portOf(web.httpServer)}`,
    });
    await page.addInitScript(() =>
      localStorage.setItem('deveye.welcome_seen', 'yes'),
    );

    return {
      page,
      directory: testApp.directory,
      pair: () => pair(page, started.pairingCode),
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export type TBrowserApp = Awaited<ReturnType<typeof createBrowserApp>>;

export async function addProject(page: Page, name: string, path: string) {
  await page.goto('/projects');
  await page.getByRole('button', { name: 'Add project', exact: true }).click();
  await page.getByLabel('Project name').fill(name);
  await page.getByLabel('Project path').fill(path);
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('link', { name: `Open ${name}` }).click();
}

async function startAgent(imports: NonNullable<ModuleMetadata['imports']>) {
  let pairingCode = '';
  const log = vi
    .spyOn(Logger.prototype, 'log')
    .mockImplementation((message: unknown) => {
      if (typeof message === 'string')
        pairingCode =
          /^DevEye pairing code: (\d{6})$/.exec(message)?.[1] ?? pairingCode;
    });

  try {
    const testApp = await createIntegrationApp({
      imports: [AuthModule, ...imports],
      providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
      configure: (app) => app.useGlobalInterceptors(new TransformInterceptor()),
    });
    await testApp.app.listen(0, '127.0.0.1');

    return {
      testApp,
      pairingCode,
      port: portOf(testApp.app.getHttpServer() as HttpServer),
    };
  } finally {
    log.mockRestore();
  }
}

function serveWeb(agentPort: number) {
  return preview({
    configFile: resolve(WEB_FOLDER, 'vite.config.ts'),
    root: WEB_FOLDER,
    preview: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      proxy: {
        '/api': { target: `http://127.0.0.1:${agentPort}`, ws: true },
      },
    },
  });
}

async function pair(page: Page, pairingCode: string) {
  expect(pairingCode).toMatch(/^\d{6}$/);
  await page.goto('/projects');
  await page.getByLabel('Pairing code').fill(pairingCode);
  const pairingResponse = page.waitForResponse((response) =>
    response.url().includes('/api/auth/pair'),
  );
  await page.getByRole('button', { name: 'Connect agent' }).click();
  expect((await pairingResponse).status()).toBe(201);
  await page.waitForURL((url) => url.pathname === '/');
}

function portOf(server: { address(): unknown }) {
  return (server.address() as AddressInfo).port;
}
