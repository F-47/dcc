import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Page } from 'playwright';
import { ProjectsModule } from '../../src/projects/projects.module.js';
import {
  addProject,
  createBrowserApp,
  type TBrowserApp,
} from '../helpers/browser-app.js';

const FILES = {
  'common/build.gradle': '',
  'users-service/build.gradle': "plugins { id 'org.springframework.boot' }",
  'frontend/package.json': '{ "dependencies": { "react": "^19.0.0" } }',
  'orders/main.py': '',
};

describe('Project apps in the browser', () => {
  let app: TBrowserApp | undefined;
  let projectPath: string;

  beforeEach(async () => {
    app = await createBrowserApp([ProjectsModule]);
    projectPath = join(app.directory, 'shop');
    for (const [name, content] of Object.entries(FILES)) {
      const file = join(projectPath, name);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
    }
    await app.pair();
    await addProject(app.page, 'Shop', projectPath);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('adds, renames and hides apps, and keeps that after a new scan', async () => {
    const { page } = app!;
    await page.getByText('3 apps', { exact: true }).waitFor();
    await page.getByText('Spring Boot').first().waitFor();

    await answerFolderWindow(page, join(projectPath, 'orders'));
    await page.getByRole('button', { name: 'Add app folder' }).click();
    await page.getByText('4 apps', { exact: true }).waitFor();

    await page.getByRole('button', { name: 'Rename users-service' }).click();
    await page.getByLabel('Name in DevEye').fill('Users API');
    await page.getByRole('button', { name: 'Save name' }).click();
    await page.getByText('Users API').waitFor();

    await page.getByRole('button', { name: 'Hide common' }).click();
    await page.getByRole('button', { name: 'Show common' }).waitFor();

    const scanned = page.waitForResponse((response) =>
      response.url().endsWith('/scan'),
    );
    await page.getByRole('button', { name: 'Scan again' }).click();
    await scanned;
    await page.reload();

    await page.getByText('3 apps', { exact: true }).waitFor();
    await page.getByText('Users API').waitFor();
    await page.getByRole('button', { name: 'Hide orders' }).waitFor();
    await page.getByRole('button', { name: 'Show common' }).click();
    await page.getByText('4 apps', { exact: true }).waitFor();
  });

  it('explains why a folder outside the project is refused', async () => {
    const { page, directory } = app!;
    await answerFolderWindow(page, directory);

    await page.getByRole('button', { name: 'Add app folder' }).click();

    await page.getByText('Choose a folder inside this project').waitFor();
    await page.getByText('3 apps', { exact: true }).waitFor();
  });
});

// The system's folder window can't be used in a headless browser.
function answerFolderWindow(page: Page, folder: string) {
  return page.route('**/api/projects/select-folder*', (route) =>
    route.fulfill({ json: { data: folder, statusCode: 201, message: '' } }),
  );
}
