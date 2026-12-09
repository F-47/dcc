import {
  AI_TOOL_NAMES,
  subagentCreateSchema,
  type TSubagent,
  type TSubagentCopy,
  type TSubagentCreate,
  type TSubagentDetail,
  type TSubagentRemoveResult,
} from '@dcc/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ProjectsService } from '../../projects/projects.service.js';
import {
  globalAgentFolders,
  projectAgentFolders,
  type TAgentFolder,
} from './agent-folders.js';
import { writeAgentContent } from './agent-file.js';
import { readAgentDetail, scanAgents } from './agents.scan.js';
import { trashAgentFile } from './agents.remove.js';
import { builtInAgents } from './built-in-agents.js';

@Injectable()
export class AgentsService {
  constructor(private readonly projectsService: ProjectsService) {}

  async findAll(projectId?: number): Promise<TSubagent[]> {
    const custom = await this.findCustom(projectId);
    return projectId ? custom : [...custom, ...builtInAgents()];
  }

  async findOne(agentId: string, projectId?: number): Promise<TSubagentDetail> {
    return readAgentDetail(await this.locate(agentId, projectId));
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

    await writeAgentFile(agent, folder);
    return this.findByName(agent.name, projectId);
  }

  async copy(
    agentId: string,
    target: TSubagentCopy,
    projectId?: number,
  ): Promise<TSubagent> {
    const source = await this.findOne(agentId, projectId);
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

  async remove(
    agentId: string,
    projectId?: number,
  ): Promise<TSubagentRemoveResult> {
    const agent = await this.locate(agentId, projectId);
    const folders = await this.folders(projectId);
    const trashedTo: string[] = [];

    for (const file of agent.files) {
      const folder = folders.find((item) => item.tool === file.tool);
      if (folder) trashedTo.push(await trashAgentFile(file, folder));
    }

    return { trashedTo };
  }

  private async findCustom(projectId?: number): Promise<TSubagent[]> {
    return scanAgents(
      await this.folders(projectId),
      projectId ? 'project' : 'global',
    );
  }

  private async folders(projectId?: number): Promise<TAgentFolder[]> {
    if (!projectId) return globalAgentFolders();

    const project = await this.projectsService.findOne(projectId);
    return projectAgentFolders(resolve(project.path));
  }

  private async locate(agentId: string, projectId?: number) {
    const agent = (await this.findCustom(projectId)).find(
      (item) => item.id === agentId,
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

async function writeAgentFile(
  agent: TSubagentCreate,
  folder: TAgentFolder,
): Promise<void> {
  await mkdir(folder.path, { recursive: true });

  try {
    await writeFile(
      join(folder.path, `${agent.name}${folder.extension}`),
      writeAgentContent(agent),
      { flag: 'wx' },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    throw new ConflictException(
      `${folder.path} already has a file named ${agent.name}${folder.extension}.`,
    );
  }
}
