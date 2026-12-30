import {
  AI_TOOL_NAMES,
  aiWorkflowCreateSchema,
  type TAiWorkflow,
  type TAiWorkflowCopy,
  type TAiWorkflowCreate,
  type TAiWorkflowTool,
  type TAiWorkflowUpdate,
} from '@deveye/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { nullIfMissing } from '../../common/file-checks.js';
import { isNetworkLinkInProject } from '../../common/network-links.js';
import {
  ensureInsideRepository,
  resolveRepositoryFile,
} from '../../common/repository-file.js';
import { ProjectsService } from '../../projects/projects.service.js';
import {
  parseWorkflow,
  updateWorkflowContent,
  writeWorkflowContent,
} from './workflow-file.js';
import {
  workflowFilePath,
  workflowFolders,
  type TWorkflowFolder,
} from './workflow-folders.js';

@Injectable()
export class WorkflowsService {
  constructor(private readonly projectsService: ProjectsService) {}

  async findAll(projectId?: number): Promise<TAiWorkflow[]> {
    const folders = await this.folders(projectId);
    const workflows = (await Promise.all(folders.map(readFolder))).flat();
    return workflows.sort(
      (a, b) => a.name.localeCompare(b.name) || a.tool.localeCompare(b.tool),
    );
  }

  async create(
    workflow: TAiWorkflowCreate,
    projectId?: number,
  ): Promise<TAiWorkflow> {
    const folder = this.folderOf(await this.folders(projectId), workflow.tool);
    const path = workflowFilePath(folder, workflow.name);

    if (projectId !== undefined) {
      const project = await this.projectsService.findOne(projectId);
      await ensureInsideRepository(resolve(project.path), path);
    }
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, writeWorkflowContent(workflow), { flag: 'wx' }).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'EEXIST') {
          throw new ConflictException(
            `${AI_TOOL_NAMES[workflow.tool]} already has a skill or command named "${workflow.name}"`,
          );
        }
        throw error;
      },
    );
    return { ...workflow, path };
  }

  async update(
    name: string,
    tool: TAiWorkflowTool,
    changes: TAiWorkflowUpdate,
    projectId?: number,
  ): Promise<TAiWorkflow> {
    const workflow = {
      ...(await this.findOne(name, tool, projectId)),
      ...changes,
    };
    if (projectId !== undefined) {
      const project = await this.projectsService.findOne(projectId);
      await resolveRepositoryFile(project.path, workflow.path);
    }
    const content = await readFile(workflow.path, 'utf8');

    await writeFile(workflow.path, updateWorkflowContent(content, workflow));
    return workflow;
  }

  async copy(
    name: string,
    copy: TAiWorkflowCopy,
    projectId?: number,
  ): Promise<TAiWorkflow> {
    const source = await this.findOne(name, copy.from, projectId);
    if (copy.agents.length !== source.steps.length) {
      throw new BadRequestException('Pick a subagent for every step');
    }

    const steps = source.steps.map((step, index) => ({
      ...step,
      agent: copy.agents[index],
    }));
    const parsed = aiWorkflowCreateSchema.safeParse({
      tool: copy.tool,
      name: source.name,
      description: source.description,
      steps,
    });
    if (!parsed.success) {
      throw new BadRequestException(
        `This workflow can't be copied: ${parsed.error.issues[0]?.message ?? 'invalid file'}`,
      );
    }

    return this.create(parsed.data, projectId);
  }

  async remove(
    name: string,
    tool: TAiWorkflowTool,
    projectId?: number,
  ): Promise<string> {
    const workflow = await this.findOne(name, tool, projectId);
    const folder = this.folderOf(await this.folders(projectId), tool);
    const moved =
      folder.layout === 'skill-folder' ? dirname(workflow.path) : workflow.path;
    const trash = join(dirname(folder.path), '.deveye-trash', 'workflows');
    const target = join(trash, `${Date.now()}-${tool}-${basename(moved)}`);

    await mkdir(trash, { recursive: true });
    await rename(moved, target);
    return target;
  }

  private async findOne(
    name: string,
    tool: TAiWorkflowTool,
    projectId?: number,
  ): Promise<TAiWorkflow> {
    const workflow = (await this.findAll(projectId)).find(
      (item) => item.name === name && item.tool === tool,
    );
    if (!workflow) throw new NotFoundException('Workflow not found');
    return workflow;
  }

  private folderOf(
    folders: TWorkflowFolder[],
    tool: TAiWorkflowTool,
  ): TWorkflowFolder {
    return folders.find((folder) => folder.tool === tool)!;
  }

  private async folders(projectId?: number): Promise<TWorkflowFolder[]> {
    if (projectId === undefined) return workflowFolders();
    const project = await this.projectsService.findOne(projectId);
    return workflowFolders(resolve(project.path));
  }
}

async function readFolder(folder: TWorkflowFolder): Promise<TAiWorkflow[]> {
  if (await isNetworkLinkInProject(folder.path, folder.projectPath)) return [];

  const entries = (await readdir(folder.path).catch(nullIfMissing)) ?? [];
  const names =
    folder.layout === 'skill-folder'
      ? entries
      : entries
          .filter((entry) => entry.endsWith('.md'))
          .map((entry) => entry.slice(0, -3));

  const workflows = await Promise.all(
    names.map((name) => readWorkflow(folder, name)),
  );
  return workflows.filter((workflow) => workflow !== null);
}

async function readWorkflow(
  folder: TWorkflowFolder,
  name: string,
): Promise<TAiWorkflow | null> {
  const path = workflowFilePath(folder, name);
  if (await isNetworkLinkInProject(path, folder.projectPath)) return null;

  const content = await readFile(path, 'utf8').catch(nullIfMissing);
  const parsed = content === null ? null : parseWorkflow(content);
  if (!parsed) return null;

  return {
    tool: folder.tool,
    name: parsed.name ?? name,
    description: parsed.description,
    steps: parsed.steps,
    path,
  };
}
