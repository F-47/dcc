import type {
  TEditor,
  TEditorId,
  TOpenFileInEditorPayload,
  TOpenInEditorPayload,
  TProjectEditors,
} from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { readdir, stat } from 'node:fs/promises';
import { isMissingPath } from '../common/file-checks.js';
import { GitCommands } from '../git/git.commands.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isLocalAbsolutePath } from '../projects/project-path.js';
import { DefaultEditorService } from './default-editor.service.js';
import {
  launchDetached,
  launchEditor,
  launchEditorAtFile,
} from './editor-launch.js';
import {
  findInstalledEditors,
  type TInstalledEditor,
} from './installed-editors.js';
import { findTerminal } from './project-terminal.js';
import {
  parseFirstChangedLine,
  resolveRepositoryFile,
  type TRepositoryFile,
} from '../common/repository-file.js';

type TProjectFolder = { path: string; editor: string | null };

@Injectable()
export class EditorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gitCommands: GitCommands,
    private readonly defaultEditor: DefaultEditorService,
  ) {}

  async findForProject(projectId: number): Promise<TProjectEditors> {
    const [project, installed] = await Promise.all([
      this.findProject(projectId),
      findInstalledEditors(),
    ]);

    return {
      editors: installed.map(toEditor),
      suggested: await this.suggestEditor(project, installed),
      terminal: (await findTerminal(project.path)) !== null,
    };
  }

  // Only the path DevEye saved for the project is opened, never one from the request.
  async open(
    projectId: number,
    { editor }: TOpenInEditorPayload,
  ): Promise<TProjectEditors> {
    const [project, installed] = await Promise.all([
      this.findProject(projectId),
      findInstalledEditors(),
    ]);
    const chosen = installed.find(({ id }) => id === editor);

    if (!chosen) {
      throw new NotFoundException(
        'This editor is not installed on this computer.',
      );
    }

    await requireFolder(project.path);
    await launchEditor(chosen.launch, project.path);
    await this.prisma.project.update({
      where: { id: projectId },
      data: { editor, lastOpenedAt: new Date() },
    });

    return {
      editors: installed.map(toEditor),
      suggested: editor,
      terminal: (await findTerminal(project.path)) !== null,
    };
  }

  async openTerminal(projectId: number): Promise<void> {
    const { path } = await this.findProject(projectId);
    const terminal = await findTerminal(path);

    if (!terminal) {
      throw new NotFoundException(
        'No terminal app was found on this computer.',
      );
    }

    await requireFolder(path);
    await launchDetached(terminal, path);
  }

  async openFile(
    projectId: number,
    { path }: TOpenFileInEditorPayload,
  ): Promise<void> {
    const [project, installed] = await Promise.all([
      this.findProject(projectId),
      findInstalledEditors(),
    ]);
    const suggested = await this.suggestEditor(project, installed);
    const editor = installed.find(({ id }) => id === suggested);

    if (!editor) {
      throw new NotFoundException('No editor is installed on this computer.');
    }

    await requireFolder(project.path);

    const root = await this.findRepositoryRoot(project.path);
    const file = await resolveRepositoryFile(root, path);
    const line = await this.findFirstChangedLine(root, file);

    await launchEditorAtFile(editor, project.path, file.absolute, line);
  }

  // `git status` lists paths from the root of the repository, which may be above the project.
  private async findRepositoryRoot(projectPath: string): Promise<string> {
    try {
      return (
        await this.gitCommands.run(
          ['rev-parse', '--show-toplevel'],
          projectPath,
        )
      ).trim();
    } catch (error) {
      if (this.gitCommands.getStderr(error).includes('not a git repository')) {
        throw new ConflictException('The project is not a Git repository.');
      }

      throw error;
    }
  }

  // A repository without commits has no HEAD to compare with, so the file opens at its top.
  private async findFirstChangedLine(
    root: string,
    file: TRepositoryFile,
  ): Promise<number | null> {
    const diff = await this.gitCommands
      .run(
        [
          'diff',
          '-U0',
          '--no-color',
          '--no-ext-diff',
          '--no-textconv',
          'HEAD',
          '--',
          `:(literal)${file.relative}`,
        ],
        root,
      )
      .catch(() => '');

    return parseFirstChangedLine(diff);
  }

  private async suggestEditor(
    { path, editor }: TProjectFolder,
    installed: TInstalledEditor[],
  ): Promise<TEditorId | null> {
    const defaultEditor = await this.defaultEditor.find();
    const chosen =
      installed.find(({ id }) => id === editor) ??
      installed.find(({ id }) => id === defaultEditor);

    if (chosen) return chosen.id;

    const entries = await readEntries(path);
    const fitting = installed.find(({ projectMarkers }) =>
      projectMarkers.some((marker) => hasMarker(entries, marker)),
    );

    return (fitting ?? installed[0])?.id ?? null;
  }

  private async findProject(id: number): Promise<TProjectFolder> {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: { path: true, editor: true },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }
}

function toEditor({ id, name }: TInstalledEditor): TEditor {
  return { id, name };
}

function hasMarker(entries: string[], marker: string) {
  return marker.startsWith('*')
    ? entries.some((entry) => entry.endsWith(marker.slice(1)))
    : entries.includes(marker);
}

async function readEntries(path: string) {
  try {
    return await readdir(path);
  } catch (error) {
    if (isMissingPath(error)) return [];

    throw error;
  }
}

async function requireFolder(path: string) {
  if (!isLocalAbsolutePath(path)) {
    throw new ConflictException(
      'The project path is not a folder on this computer.',
    );
  }

  try {
    if ((await stat(path)).isDirectory()) return;
  } catch (error) {
    if (!isMissingPath(error)) throw error;
  }

  throw new NotFoundException('The project folder was not found.');
}
