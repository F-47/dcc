import type { TEditorId } from '@deveye/shared';
import { NotFoundException } from '@nestjs/common';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GitCommands } from '../git/git.commands.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { DefaultEditorService } from './default-editor.service.js';
import { launchDetached, launchEditor } from './editor-launch.js';
import { EditorsService } from './editors.service.js';
import { findInstalledEditors } from './installed-editors.js';
import { KNOWN_EDITORS } from './known-editors.js';
import { findTerminal } from './project-terminal.js';

vi.mock('./installed-editors.js', () => ({ findInstalledEditors: vi.fn() }));
vi.mock('./editor-launch.js', () => ({
  launchEditor: vi.fn(),
  launchDetached: vi.fn(),
}));
vi.mock('./project-terminal.js', () => ({ findTerminal: vi.fn() }));

const PROJECT_ID = 1;

function install(...ids: TEditorId[]) {
  vi.mocked(findInstalledEditors).mockResolvedValue(
    KNOWN_EDITORS.filter(({ id }) => ids.includes(id)).map((editor) => ({
      ...editor,
      launch: { program: editor.command, args: [] },
    })),
  );
}

describe('EditorsService', () => {
  const update = vi.fn();
  let folder: string;
  let defaultEditor: TEditorId | null;
  let project: { path: string; editor: string | null };
  let service: EditorsService;

  const suggest = async () =>
    (await service.findForProject(PROJECT_ID)).suggested;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'deveye-editors-'));
    project = { path: folder, editor: null };
    defaultEditor = null;
    install('vscode', 'webstorm');
    vi.mocked(launchEditor).mockReset().mockResolvedValue();
    vi.mocked(launchDetached).mockReset().mockResolvedValue();
    vi.mocked(findTerminal).mockResolvedValue({ program: 'wt', args: [] });
    update.mockReset().mockResolvedValue({});

    const prisma = {
      project: {
        findUnique: vi.fn(() => Promise.resolve(project)),
        update,
      },
    };

    service = new EditorsService(
      prisma as unknown as PrismaService,
      {} as GitCommands,
      {
        find: () => Promise.resolve(defaultEditor),
      } as unknown as DefaultEditorService,
    );
  });

  afterEach(() => rm(folder, { recursive: true, force: true }));

  describe('suggestion', () => {
    it('lists only installed editors, first one suggested by default', async () => {
      expect(await service.findForProject(PROJECT_ID)).toEqual({
        editors: [
          { id: 'vscode', name: 'VS Code' },
          { id: 'webstorm', name: 'WebStorm' },
        ],
        suggested: 'vscode',
        terminal: true,
      });
    });

    it('follows the settings folder the project keeps', async () => {
      await mkdir(join(folder, '.idea'));

      expect(await suggest()).toBe('webstorm');
    });

    it('matches project files by extension', async () => {
      install('vscode', 'rider');
      await writeFile(join(folder, 'app.sln'), '');

      expect(await suggest()).toBe('rider');
    });

    it('prefers the editor last used for the project', async () => {
      await mkdir(join(folder, '.vscode'));
      project.editor = 'webstorm';

      expect(await suggest()).toBe('webstorm');
    });

    it('uses the default editor over the settings folder', async () => {
      await mkdir(join(folder, '.vscode'));
      defaultEditor = 'webstorm';

      expect(await suggest()).toBe('webstorm');
    });

    it('prefers the editor last used for the project over the default', async () => {
      project.editor = 'vscode';
      defaultEditor = 'webstorm';

      expect(await suggest()).toBe('vscode');
    });

    it('skips a last used editor that is no longer installed', async () => {
      project.editor = 'cursor';

      expect(await suggest()).toBe('vscode');
    });

    it('suggests nothing when no editor is installed', async () => {
      install();

      expect(await service.findForProject(PROJECT_ID)).toEqual({
        editors: [],
        suggested: null,
        terminal: true,
      });
    });
  });

  describe('opening', () => {
    it('opens the saved project folder and remembers the editor', async () => {
      const result = await service.open(PROJECT_ID, { editor: 'webstorm' });

      expect(launchEditor).toHaveBeenCalledWith(
        { program: 'webstorm', args: [] },
        folder,
      );
      expect(update).toHaveBeenCalledWith({
        where: { id: PROJECT_ID },
        data: { editor: 'webstorm', lastOpenedAt: expect.any(Date) as Date },
      });
      expect(result.suggested).toBe('webstorm');
    });

    it('refuses an editor that is not installed', async () => {
      await expect(
        service.open(PROJECT_ID, { editor: 'cursor' }),
      ).rejects.toThrow(NotFoundException);
      expect(launchEditor).not.toHaveBeenCalled();
    });

    it('refuses a project folder that is gone', async () => {
      project.path = join(folder, 'missing');

      await expect(
        service.open(PROJECT_ID, { editor: 'vscode' }),
      ).rejects.toThrow('folder was not found');
      expect(launchEditor).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });
  });

  describe('terminal', () => {
    it('opens the terminal in the saved project folder', async () => {
      await service.openTerminal(PROJECT_ID);

      expect(launchDetached).toHaveBeenCalledWith(
        { program: 'wt', args: [] },
        folder,
      );
    });

    it('refuses when no terminal app is found', async () => {
      vi.mocked(findTerminal).mockResolvedValue(null);

      await expect(service.openTerminal(PROJECT_ID)).rejects.toThrow(
        'No terminal app',
      );
      expect(launchDetached).not.toHaveBeenCalled();
    });
  });
});
