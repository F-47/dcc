import { createBrowserApp, type TBrowserApp } from '../helpers/browser-app.js';

describe('Starting the web app', () => {
  let app: TBrowserApp | undefined;

  beforeEach(async () => {
    app = await createBrowserApp([]);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('follows the system theme until the user has chosen one', async () => {
    const { page } = app!;
    const theme = () => page.locator('html').getAttribute('class');

    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.getByLabel('Pairing code').waitFor();
    expect(await theme()).toBe('light');

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.locator('html.dark').waitFor();

    await page.evaluate(() => localStorage.setItem('vite-ui-theme', 'light'));
    await page.reload();
    await page.getByLabel('Pairing code').waitFor();
    expect(await theme()).toBe('light');
  });

  it('shows the eye while loading and removes it afterwards', async () => {
    const { page } = app!;
    let finishLoading = () => {};
    const isLoading = new Promise<void>((resolve) => (finishLoading = resolve));
    await page.route('**/assets/*.js', async (route) => {
      await isLoading;
      await route.continue();
    });

    await page.goto('/', { waitUntil: 'commit' });
    const eye = page.getByRole('status', { name: 'Loading DevEye' });
    await eye.waitFor();
    await page.waitForFunction(
      () =>
        document.querySelector<HTMLImageElement>('#loading img')?.naturalWidth,
    );

    finishLoading();
    await eye.waitFor({ state: 'hidden' });
  });
});
