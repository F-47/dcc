import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { GitModule } from '../../src/git/git.module.js';
import {
  addProject,
  createBrowserApp,
  type TBrowserApp,
} from '../helpers/browser-app.js';

const git = promisify(execFile);

describe('Project browser journey', () => {
  let app: TBrowserApp | undefined;

  beforeEach(async () => {
    app = await createBrowserApp([GitModule]);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('pairs, registers a project, and displays its Git changes', async () => {
    const { page, directory, pair } = app!;
    const projectPath = join(directory, 'repository');
    await mkdir(projectPath);
    await git('git', ['init', '--initial-branch=main'], { cwd: projectPath });
    await writeFile(join(projectPath, 'untracked.txt'), 'Browser test\n');

    await pair();
    await addProject(page, 'Browser project', projectPath);
    await page.getByRole('button', { name: 'Git', exact: true }).click();
    await page.getByRole('link', { name: 'Changes', exact: true }).click();
    await page.getByText('untracked.txt').waitFor();
    expect(await page.getByText('untracked.txt').isVisible()).toBe(true);
  });
});
