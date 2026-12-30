import {
  AI_TOOL_NAMES,
  subagentCreateSchema,
  type TSubagent,
  type TSubagentCopy,
  type TSubagentCreate,
  type TSubagentDetail,
  type TSubagentEffortChange,
  type TSubagentRemoveResult,
} from '@deveye/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ensureInsideRepository } from '../../common/repository-file.js';
import { writeText } from '../../common/text-file.js';
import { ProjectsService } from '../../projects/projects.service.js';
import {
  globalSubagentFolders,
  projectSubagentFolders,
  type TSubagentFolder,
} from './subagent-folders.js';
import { setSubagentEffort, writeSubagentContent } from './subagent-file.js';
import { readSubagentDetail, scanSubagents } from './subagents.scan.js';
import { trashSubagentFile } from './subagents.remove.js';
import { builtInSubagents } from './built-in-subagents.js';

@Injectable()
export class SubagentsService {
  constructor(private readonly projectsService: ProjectsService) {}

  async findAll(projectId?: number): Promise<TSubagent[]> {
    const custom = await this.findCustom(projectId);
    return projectId ? custom : [...custom, ...builtInSubagents()];
  }

  async findOne(
    subagentId: string,
    projectId?: number,
  ): Promise<TSubagentDetail> {
    return readSubagentDetail(await this.locate(subagentId, projectId));
  }

  async create(agent: TSubagentCreate, projectId?: number): Promise<TSubagent> {
    const existing = await this.findCustom(projectId);
    const taken = existing.some(
      (item) =>
        item.name.toLowerCase() === agent.name &&
        item.tools.includes(agent.tool),
    );

    if (taken) {
      throw new ConflictException(
        `${AI_TOOL_NAMES[agent.tool]} already has a subagent named "${agent.name}". Pick another name.`,
      );
    }

    const folder = (await this.folders(projectId)).find(
      (item) => item.tool === agent.tool,
    );
    if (!folder) throw new NotFoundException('No agents folder for this tool');

    if (projectId) {
      const project = await this.projectsService.findOne(projectId);
      await ensureInsideRepository(resolve(project.path), folder.path);
    }
    await writeSubagentFile(agent, folder);
    return this.findByName(agent.name, projectId);
  }

  async copy(
    subagentId: string,
    target: TSubagentCopy,
    projectId?: number,
  ): Promise<TSubagent> {
    const source = await this.findOne(subagentId, projectId);
    const parsed = subagentCreateSchema.safeParse({
      ...target,
      name: source.name.toLowerCase(),
      description: source.description ?? source.name,
      instructions: source.instructions,
    });

    if (!parsed.success) {
      throw new BadRequestException(
        `This subagent can't be copied: ${parsed.error.issues[0]?.message ?? 'invalid file'}`,
      );
    }

    return this.create(parsed.data, projectId);
  }

  async setEffort(
    subagentId: string,
    { tool, effort }: TSubagentEffortChange,
    projectId?: number,
  ): Promise<TSubagentDetail> {
    const agent = await this.locate(subagentId, projectId);
    const files = agent.files.filter((file) => file.tool === tool);
    if (files.length === 0) {
      throw new NotFoundException(
        `${AI_TOOL_NAMES[tool]} doesn't have this subagent`,
      );
    }

    const project =
      projectId && (await this.projectsService.findOne(projectId));
    for (const { path } of files) {
      if (project) await ensureInsideRepository(resolve(project.path), path);
      const text = await readFile(path, 'utf8');
      await writeText(path, setSubagentEffort(text, tool, effort));
    }

    return this.findOne(subagentId, projectId);
  }

  async remove(
    subagentId: string,
    projectId?: number,
  ): Promise<TSubagentRemoveResult> {
    const agent = await this.locate(subagentId, projectId);
    const folders = await this.folders(projectId);
    const trashedTo: string[] = [];

    for (const file of agent.files) {
      const folder = folders.find((item) => item.tool === file.tool);
      if (folder) trashedTo.push(await trashSubagentFile(file, folder));
    }

    return { trashedTo };
  }

  private async findCustom(projectId?: number): Promise<TSubagent[]> {
    return scanSubagents(
      await this.folders(projectId),
      projectId ? 'project' : 'global',
    );
  }

  private async folders(projectId?: number): Promise<TSubagentFolder[]> {
    if (!projectId) return globalSubagentFolders();

    const project = await this.projectsService.findOne(projectId);
    return projectSubagentFolders(resolve(project.path));
  }

  private async locate(subagentId: string, projectId?: number) {
    const agent = (await this.findCustom(projectId)).find(
      (item) => item.id === subagentId,
    );
    if (!agent) throw new NotFoundException('Subagent not found');

    return agent;
  }

  private async findByName(name: string, projectId?: number) {
    const agent = (await this.findCustom(projectId)).find(
      (item) => item.name.toLowerCase() === name,
    );
    if (!agent) throw new NotFoundException('Subagent not found after saving');

    return agent;
  }
}

async function writeSubagentFile(
  agent: TSubagentCreate,
  folder: TSubagentFolder,
): Promise<void> {
  await mkdir(folder.path, { recursive: true });

  try {
    await writeFile(
      join(folder.path, `${agent.name}${folder.extension}`),
      writeSubagentContent(agent),
      { flag: 'wx' },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    throw new ConflictException(
      `${folder.path} already has a file named ${agent.name}${folder.extension}.`,
    );
  }
}
