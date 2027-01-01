import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from 'playwright';
import { DevServersModule } from '../../src/dev-servers/dev-servers.module.js';
import { ProjectsModule } from '../../src/projects/projects.module.js';
import { WorkflowsModule } from '../../src/workflows/workflows.module.js';
import {
  addProject,
  createBrowserApp,
  type TBrowserApp,
} from '../helpers/browser-app.js';

const FILES = {
  'package.json': JSON.stringify({
    name: 'shop',
    scripts: { broken: 'node broken.cjs', dev: 'node server.cjs' },
  }),
  'package-lock.json': '{}',
  'server.cjs':
    "console.log('Shop is ready'); setTimeout(() => process.exit(0), 50000);",
  'broken.cjs': "console.error('No database'); process.exit(3);",
  'build.cjs': "require('node:fs').writeFileSync('built', '');",
};

describe('Running scripts in the browser', () => {
  let app: TBrowserApp | undefined;
  let projectPath: string;
  let projectUrl: string;

  beforeEach(async () => {
    app = await createBrowserApp([
      ProjectsModule,
      DevServersModule,
      WorkflowsModule,
    ]);
    projectPath = join(app.directory, 'shop');
    await mkdir(projectPath);
    for (const [name, content] of Object.entries(FILES))
      await writeFile(join(projectPath, name), content);
    await app.pair();
    await addProject(app.page, 'Shop', projectPath);
    await app.page.waitForURL(/\/projects\/\d+$/);
    projectUrl = new URL(app.page.url()).pathname;
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('starts a dev server, shows its live output and stops it', async () => {
    const { page } = app!;
    await startServer(page, projectUrl, 'dev');
    await page.getByText('running', { exact: true }).waitFor();

    await page.getByRole('link', { name: 'Logs' }).click();
    await page.getByText('Live', { exact: true }).waitFor();
    await page.getByText('Shop is ready', { exact: true }).waitFor();

    await page.getByRole('link', { name: 'Dev servers' }).last().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await page.getByText('stopped', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Delete server' }).click();
    await page.getByRole('button', { name: 'Run again' }).waitFor({
      state: 'hidden',
    });
  });

  it('shows that a server crashed and why', async () => {
    const { page } = app!;
    await startServer(page, projectUrl, 'broken');
    await page.getByText('crashed', { exact: true }).waitFor();

    await page.getByRole('link', { name: 'Logs' }).click();
    await page.getByText('No database', { exact: true }).waitFor();
  });

  it('builds a workflow, runs it in order and skips the rest after a failure', async () => {
    const { page } = app!;
    await page.goto('/workflows/new');
    await page.getByLabel('Name').fill('Release');
    await fillRow(page, 1, 'node build.cjs');
    await page.getByRole('button', { name: 'Add row' }).click();
    await fillRow(page, 2, 'node broken.cjs');
    await page.getByRole('button', { name: 'Add row' }).click();
    await fillRow(page, 3, 'node server.cjs');
    await choose(page, 'Run rows', 'One by one');
    await page.getByRole('button', { name: 'Create workflow' }).click();

    await page.getByRole('button', { name: 'Run', exact: true }).click();
    const rows = page.getByRole('article').getByRole('listitem');
    await rows.nth(0).getByText('ready', { exact: true }).waitFor();
    await rows.nth(1).getByText('failed', { exact: true }).waitFor();
    await rows.nth(2).getByText('skipped', { exact: true }).waitFor();
    await access(join(projectPath, 'built'));

    await page.getByRole('button', { name: 'Delete workflow' }).click();
    await page
      .getByRole('alertdialog')
      .or(page.getByRole('dialog'))
      .getByRole('button', { name: 'Delete workflow' })
      .click();
    await page.getByText('No workflows yet').waitFor();
  });
});

async function startServer(page: Page, projectUrl: string, script: string) {
  await page.goto(`${projectUrl}/dev-servers`);
  await page.getByRole('button', { name: 'Start server' }).first().click();
  await choose(page, 'Script', script);
  await page.getByRole('button', { name: 'Start Server', exact: true }).click();
}

async function fillRow(page: Page, row: number, command: string) {
  await choose(page, `Row ${row} project`, 'Shop');
  await choose(page, `Row ${row} script`, 'Custom command');
  await page.getByLabel(`Row ${row} command`).fill(command);
}

async function choose(page: Page, field: string, option: string) {
  await page.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option }).click();
}
