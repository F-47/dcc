import {
  AI_TOOL_NAMES,
  type TAiToolId,
  type TGlobalInstructions,
  type TProjectMemory,
} from '@deveye/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { nullIfMissing, pathExists } from '../../common/file-checks.js';
import { openPath } from '../../common/open-path.js';
import { DefaultEditorService } from '../../editors/default-editor.service.js';
import { openInDefaultEditor } from '../../editors/editor-launch.js';
import { ProjectsService } from '../../projects/projects.service.js';
import {
  copyClaudeRules,
  readGlobalInstructions,
} from './global-instructions.js';
import {
  projectMemoryFolder,
  readProjectMemory,
  trashMemory,
  updateMemory,
} from './project-memory.js';

@Injectable()
export class MemoryService {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly defaultEditor: DefaultEditorService,
  ) {}

  findGlobalInstructions(): Promise<TGlobalInstructions> {
    return readGlobalInstructions();
  }

  async openInstructions(tool: TAiToolId): Promise<void> {
    const { tools } = await readGlobalInstructions();
    const path = tools.find((item) => item.tool === tool)?.path;

    if (!path || !(await pathExists(path))) {
      throw new NotFoundException(
        `${AI_TOOL_NAMES[tool]} has no global rules file yet`,
      );
    }

    if (!(await openInDefaultEditor(path, await this.defaultEditor.find()))) {
      throw new NotFoundException('No editor is installed on this computer.');
    }
  }

  async copyInstructions(tool: TAiToolId): Promise<TGlobalInstructions> {
    await copyClaudeRules(tool);
    return readGlobalInstructions();
  }

  async findProjectMemory(projectId: number): Promise<TProjectMemory> {
    return readProjectMemory(await this.projectPath(projectId));
  }

  async update(
    projectId: number,
    fileName: string,
    content: string,
  ): Promise<void> {
    await updateMemory(await this.projectPath(projectId), fileName, content);
  }

  async remove(projectId: number, fileName: string): Promise<void> {
    await trashMemory(await this.projectPath(projectId), fileName);
  }

  async openFolder(projectId: number): Promise<void> {
    const folder = projectMemoryFolder(await this.projectPath(projectId));
    const info = await stat(folder).catch(nullIfMissing);
    if (!info?.isDirectory()) {
      throw new NotFoundException(
        'Claude Code has no memory folder for this project yet',
      );
    }
    await openPath(folder);
  }

  private async projectPath(projectId: number): Promise<string> {
    return resolve((await this.projectsService.findOne(projectId)).path);
  }
}
