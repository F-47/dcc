import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { BookmarksModule } from '../../src/bookmarks/bookmarks.module.js';
import { EnvFilesModule } from '../../src/env-files/env-files.module.js';
import { FilesModule } from '../../src/files/files.module.js';
import { ProjectsModule } from '../../src/projects/projects.module.js';
import { TodosModule } from '../../src/todos/todos.module.js';
import {
  addProject,
  createBrowserApp,
  type TBrowserApp,
} from '../helpers/browser-app.js';

const FILES = {
  'package.json': '{ "name": "shop" }',
  '.env': '# Local settings\nDB_URL=postgres://secret\n',
  '.env.example': 'DB_URL=\nAPI_KEY=\n',
  'src/cart/total.ts': 'export const total = 42;\n',
};

describe('Project pages in the browser', () => {
  let app: TBrowserApp | undefined;
  let projectPath: string;
  let projectUrl: string;

  beforeEach(async () => {
    app = await createBrowserApp([
      ProjectsModule,
      TodosModule,
      EnvFilesModule,
      FilesModule,
      BookmarksModule,
    ]);
    projectPath = join(app.directory, 'shop');
    for (const [name, content] of Object.entries(FILES)) {
      const file = join(projectPath, name);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
    }
    await app.pair();
    await addProject(app.page, 'Shop', projectPath);
    await app.page.waitForURL(/\/projects\/\d+$/);
    projectUrl = new URL(app.page.url()).pathname;
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('adds, edits, completes, reopens and removes a todo', async () => {
    const { page } = app!;
    const dialog = page.getByRole('dialog', { name: /^(Add new|Edit) todo$/ });
    await page.goto(`${projectUrl}/todos`);
    await page.getByText('No todos yet').waitFor();

    await page.getByRole('button', { name: 'Add todo' }).click();
    await dialog.getByRole('button', { name: 'Add todo' }).click();
    await dialog.getByRole('alert').first().waitFor();
    await dialog.getByLabel('Title').fill('Fix the cart');
    await dialog.getByLabel('Due date').fill('2020-01-15');
    await dialog.getByRole('button', { name: 'Add todo' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.getByText('Overdue Jan 15, 2020').waitFor();

    await page.getByRole('button', { name: 'Edit todo' }).click();
    await dialog.getByLabel('Title').fill('Fix the cart total');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await dialog.waitFor({ state: 'hidden' });

    await page
      .getByRole('button', { name: 'Complete "Fix the cart total"' })
      .click();
    await page.getByText('Nothing left to do.').waitFor();
    await page.reload();
    await page.getByRole('tab', { name: 'Completed (1)' }).click();
    await page
      .getByRole('button', { name: 'Reopen "Fix the cart total"' })
      .click();
    await page.getByRole('tab', { name: 'Open (1)' }).click();

    await page.getByRole('button', { name: 'Delete todo' }).click();
    await page.getByRole('button', { name: 'Remove todo' }).click();
    await page.getByText('No todos yet').waitFor();
  });

  it('keeps .env values hidden until asked and saves changes to the file', async () => {
    const { page } = app!;
    const envFile = () => readFile(join(projectPath, '.env'), 'utf8');
    await page.goto(`${projectUrl}/environment`);

    const showValue = page.getByRole('button', { name: 'Show DB_URL' });
    await showValue.waitFor();
    expect(await page.getByText('postgres://secret').count()).toBe(0);
    await showValue.click();
    await page.getByText('postgres://secret').waitFor();
    await page.getByRole('button', { name: 'Hide DB_URL' }).click();
    await page.getByText('postgres://secret').waitFor({ state: 'hidden' });

    await page.getByRole('button', { name: 'Edit DB_URL' }).click();
    await page.getByPlaceholder('Value').fill('postgres://local');
    await page.getByRole('button', { name: 'Save DB_URL' }).click();
    await page.getByText('DB_URL was saved in .env.').waitFor();
    expect(await envFile()).toBe('# Local settings\nDB_URL=postgres://local\n');

    await page.getByRole('button', { name: 'Add value for API_KEY' }).click();
    await page.getByPlaceholder('Value').fill('abc123');
    await page.getByRole('button', { name: 'Save API_KEY' }).click();
    await page.getByRole('button', { name: 'Show API_KEY' }).waitFor();
    expect(await envFile()).toContain('API_KEY=abc123');
  });

  it('finds a file by name, shows it and keeps a bookmark with a note', async () => {
    const { page } = app!;
    await page.goto(`${projectUrl}/code`);

    await page.getByRole('button', { name: 'Go to file' }).click();
    await page.getByPlaceholder('Go to file…').fill('total');
    await page.getByRole('option', { name: 'src/cart/total.ts' }).click();
    await page.waitForURL(`**${projectUrl}/code/src/cart/total.ts`);
    await page.getByText('export const total = 42;').waitFor();

    await page
      .getByRole('button', { name: 'Bookmark this file' })
      .last()
      .click();
    await page.getByRole('button', { name: 'Add note' }).click();
    await page.getByRole('textbox', { name: 'Note' }).fill('Totals start here');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Add a note' })
      .waitFor({ state: 'hidden' });

    await page.goto(projectUrl);
    await page.getByText('Totals start here').click();
    await page.waitForURL(`**${projectUrl}/code/src/cart/total.ts`);
  });
});
