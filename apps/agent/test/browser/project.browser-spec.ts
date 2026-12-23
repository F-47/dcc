import { Logger } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { AuthGuard } from '../../src/auth/auth.guard.js';
import { AuthModule } from '../../src/auth/auth.module.js';
import { TransformInterceptor } from '../../src/common/interceptors/transform.interceptor.js';
import { GitModule } from '../../src/git/git.module.js';
import {
  createIntegrationApp,
  type TIntegrationApp,
} from '../helpers/integration-app.js';

const git = promisify(execFile);

describe('Project browser journey', () => {
  let testApp: TIntegrationApp | undefined;
  let web: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let page: Page;
  let projectPath: string;
  let pairingCode = '';

  beforeEach(async () => {
    const log = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        if (typeof message === 'string')
          pairingCode =
            /^dcc pairing code: (\d{6})$/.exec(message)?.[1] ?? pairingCode;
      });
    try {
      testApp = await createIntegrationApp({
        imports: [AuthModule, GitModule],
        providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
        configure: (app) =>
          app.useGlobalInterceptors(new TransformInterceptor()),
      });
    } finally {
      log.mockRestore();
    }
    await testApp.app.listen(0, '127.0.0.1');
    const agentPort = (
      (testApp.app.getHttpServer() as HttpServer).address() as AddressInfo
    ).port;
    projectPath = join(testApp.directory, 'repository');
    await mkdir(projectPath);
    await git('git', ['init', '--initial-branch=main'], { cwd: projectPath });
    await writeFile(join(projectPath, 'untracked.txt'), 'Browser test\n');

    web = await createServer({
      envDir: false,
      // In CI the fixture folder is in memory; bundling dependencies on the runner's disk outlasts the page load.
      cacheDir: join(testApp.directory, 'vite-cache'),
      configFile: resolve(import.meta.dirname, '../../../web/vite.config.ts'),
      root: resolve(import.meta.dirname, '../../../web'),
      server: {
        host: '127.0.0.1',
        port: 0,
        strictPort: false,
        proxy: {
          '/api': { target: `http://127.0.0.1:${agentPort}`, ws: true },
        },
      },
    });
    await web.listen();
    const webPort = (web.httpServer!.address() as AddressInfo).port;
    browser = await chromium.launch({
      headless: true,
      ...(process.env.DCC_BROWSER_CHANNEL
        ? { channel: process.env.DCC_BROWSER_CHANNEL }
        : {}),
    });
    page = await browser.newPage({ baseURL: `http://127.0.0.1:${webPort}` });
    page.setDefaultNavigationTimeout(90_000);
  });

  afterEach(async () => {
    await browser?.close();
    browser = undefined;
    await web?.close();
    web = undefined;
    await testApp?.close();
    testApp = undefined;
    pairingCode = '';
  });

  it('pairs, registers a project, and displays its Git changes', async () => {
    expect(pairingCode).toMatch(/^\d{6}$/);
    await page.goto('/projects');
    await page.getByLabel('Pairing code').fill(pairingCode);
    const pairingResponse = page.waitForResponse((response) =>
      response.url().includes('/api/auth/pair'),
    );
    await page.getByRole('button', { name: 'Connect agent' }).click();
    const response = await pairingResponse;
    expect(response.status()).toBe(201);
    await page.waitForURL((url) => url.pathname === '/');
    await page.goto('/projects');
    await page
      .getByRole('button', { name: 'Add project', exact: true })
      .click();
    await page.getByLabel('Project name').fill('Browser project');
    await page.getByLabel('Project path').fill(projectPath);
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('link', { name: 'Open Browser project' }).click();
    await page.getByRole('button', { name: 'Git', exact: true }).click();
    await page.getByRole('link', { name: 'Changes', exact: true }).click();
    await page.getByText('untracked.txt').waitFor();
    expect(await page.getByText('untracked.txt').isVisible()).toBe(true);
  });
});
