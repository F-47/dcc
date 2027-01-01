import {
  parsePackageManager,
  type TCreateProjectPayload,
  type TParsedProjectsQuery,
  type TProjectAppChoice,
  type TProjectGroup,
  type TProjectScripts,
  type TUpdateProjectAppPayload,
  type TUpdateProjectPayload,
} from '@deveye/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { pickFolder } from 'native-folder-picker';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GitConfigReleaseService } from '../git/git-config-release.service.js';
import { ProjectMetadataService } from './project-metadata/project-metadata.service.js';
import { IS_DESKTOP } from '../config/app-mode.js';
import { pickFolderInDesktop } from '../desktop/desktop-folder-picker.js';
import { toFolderPickerException } from './folder-picker.errors.js';
import { withFolderState } from './project-path.js';
import { openPath } from '../common/open-path.js';
import { resolveRepositoryDirectory } from '../common/repository-file.js';
import { readPackageJson } from '../common/package-json.js';

const projectInclude = {
  metadata: true,
  packages: {
    orderBy: {
      path: 'asc',
    },
  },
  appChoices: {
    select: { path: true, label: true, isAdded: true, isHidden: true },
    orderBy: { path: 'asc' },
  },
  gitAccount: {
    select: { host: true, username: true },
  },
} satisfies Prisma.ProjectInclude;

function withBlankGroupCleared<T extends { group?: string | null }>(
  data: T,
): T {
  return data.group === undefined
    ? data
    : { ...data, group: data.group || null };
}

function notInsideProject() {
  return new BadRequestException('Choose a folder inside this project');
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectMetadataService: ProjectMetadataService,
    private readonly gitConfigRelease: GitConfigReleaseService,
  ) {}

  async findAll({ limit, offset, search, group }: TParsedProjectsQuery) {
    const where: Prisma.ProjectWhereInput = {
      ...(search && {
        OR: [{ name: { contains: search } }, { path: { contains: search } }],
      }),
      ...(group && { group }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        include: projectInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: offset,
        take: limit,
        where,
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      items: await Promise.all(items.map(withFolderState)),
      pagination: {
        limit,
        offset,
        total,
        hasMore: offset + items.length < total,
      },
    };
  }

  async findGroups(): Promise<TProjectGroup[]> {
    const groups = await this.prisma.project.groupBy({
      by: ['group'],
      where: { group: { not: null } },
      _count: { _all: true },
      orderBy: { group: 'asc' },
    });

    return groups.map(({ group, _count }) => ({
      name: group ?? '',
      count: _count._all,
    }));
  }

  async findRecent(limit = 6) {
    const projects = await this.prisma.project.findMany({
      where: {
        lastOpenedAt: { not: null },
      },
      orderBy: [{ lastOpenedAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: projectInclude,
    });

    return Promise.all(projects.map(withFolderState));
  }

  async findOne(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: projectInclude,
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }

  async openFolder(id: number): Promise<void> {
    const project = await withFolderState(await this.findOne(id));
    if (project.folderMissing) {
      throw new NotFoundException(`The folder ${project.path} was not found`);
    }
    await openPath(project.path);
  }

  async markAsOpened(id: number) {
    const project = await this.prisma.project.update({
      where: { id },
      data: {
        lastOpenedAt: new Date(),
      },
      include: projectInclude,
    });

    return withFolderState(project);
  }

  // Nothing is saved when the folder can't be read, so the last result stays.
  async scan(id: number) {
    const { path, appChoices } = await this.findOne(id);
    const stack = await this.projectMetadataService.detect(path, appChoices);

    await this.prisma.$transaction((tx) =>
      this.projectMetadataService.save(id, stack, tx),
    );

    return withFolderState(await this.findOne(id));
  }

  async addApp(id: number, folder: string) {
    const project = await this.findOne(id);
    const { relative: path } = await resolveRepositoryDirectory(
      project.path,
      folder,
    ).catch((error: unknown) => {
      if (error instanceof BadRequestException) throw notInsideProject();
      throw error;
    });
    if (path === '') throw notInsideProject();

    return this.saveAppChoice(project, path, {
      isAdded: true,
      isHidden: false,
    });
  }

  async updateApp(
    id: number,
    { path, label, isHidden }: TUpdateProjectAppPayload,
  ) {
    const project = await this.findOne(id);
    const isKnown = [...project.packages, ...project.appChoices].some(
      (app) => app.path === path,
    );
    if (!isKnown) {
      throw new NotFoundException(`${path} is not an app of this project`);
    }

    return this.saveAppChoice(project, path, {
      ...(label !== undefined && { label: label || null }),
      ...(isHidden !== undefined && { isHidden }),
    });
  }

  private async saveAppChoice(
    project: Awaited<ReturnType<ProjectsService['findOne']>>,
    path: string,
    changes: Partial<Omit<TProjectAppChoice, 'path'>>,
  ) {
    const { id: projectId, appChoices } = project;
    const choice: TProjectAppChoice = {
      label: null,
      isAdded: false,
      isHidden: false,
      ...appChoices.find((saved) => saved.path === path),
      ...changes,
      path,
    };
    const stack = await this.projectMetadataService.detect(project.path, [
      ...appChoices.filter((saved) => saved.path !== path),
      choice,
    ]);

    await this.prisma.$transaction(async (tx) => {
      await tx.projectAppChoice.upsert({
        where: { projectId_path: { projectId, path } },
        create: { projectId, ...choice },
        update: changes,
      });
      await this.projectMetadataService.save(projectId, stack, tx);
    });

    return withFolderState(await this.findOne(projectId));
  }

  async create(data: TCreateProjectPayload) {
    const stack = await this.projectMetadataService.detect(data.path);

    const created = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          ...withBlankGroupCleared(data),
          lastOpenedAt: new Date(),
        },
      });

      await this.projectMetadataService.save(project.id, stack, tx);

      return tx.project.findUniqueOrThrow({
        where: { id: project.id },
        include: projectInclude,
      });
    });

    return withFolderState(created);
  }

  async update(id: number, changes: TUpdateProjectPayload) {
    const data = withBlankGroupCleared(changes);
    const existingProject = await this.findOne(id);

    const isMoved = Boolean(data.path) && data.path !== existingProject.path;

    const stack =
      isMoved && data.path
        ? await this.projectMetadataService.detect(
            data.path,
            existingProject.appChoices,
          )
        : null;
    const save = async (tx: Prisma.TransactionClient) => {
      await tx.project.update({
        where: { id },
        // The account was applied to the old folder, not to the new one.
        data: isMoved ? { ...data, gitAccountId: null } : data,
      });

      if (stack) {
        await this.projectMetadataService.save(id, stack, tx);
      }

      return tx.project.findUniqueOrThrow({
        where: { id },
        include: projectInclude,
      });
    };

    const updated = await (isMoved
      ? this.gitConfigRelease.release(existingProject, save)
      : this.prisma.$transaction(save));

    return withFolderState(updated);
  }

  async remove(id: number) {
    const project = await this.findOne(id);

    return this.gitConfigRelease.release(project, (tx) =>
      tx.project.delete({ where: { id } }),
    );
  }

  async selectFolder(
    signal: AbortSignal,
    projectId?: number,
  ): Promise<string | null> {
    if (IS_DESKTOP) {
      if (projectId !== undefined) {
        return pickFolderInDesktop((await this.findOne(projectId)).path);
      }

      const latest = await this.prisma.project.findFirst({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { path: true },
      });

      return pickFolderInDesktop(latest ? dirname(latest.path) : homedir());
    }

    try {
      return await pickFolder({
        title:
          projectId === undefined
            ? 'Select a project folder'
            : 'Select a folder inside the project',
        signal,
      });
    } catch (error) {
      if (signal.aborted) return null;

      throw toFolderPickerException(error);
    }
  }

  async findScripts(projectId: number): Promise<TProjectScripts> {
    const project = await this.findOne(projectId);

    const workspaces = [
      {
        name: 'Root',
        path: '.',
        packageManager: project.metadata?.packageManager,
      },
      ...project.packages.map((pkg) => ({
        name:
          project.appChoices.find(({ path }) => path === pkg.path)?.label ??
          pkg.path,
        path: pkg.path,
        packageManager: pkg.packageManager,
      })),
    ];

    const results = await Promise.all(
      workspaces.map(async (workspace) => {
        try {
          const packageJson = await readPackageJson(
            resolve(project.path, workspace.path),
          );

          const scripts = Object.entries(packageJson?.scripts ?? {})
            .filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === 'string' && entry[1].trim().length > 0,
            )
            .map(([name, command]) => ({
              name,
              command,
            }));

          if (scripts.length === 0) {
            return null;
          }

          return {
            name: workspace.name,
            path: workspace.path,
            packageManager: parsePackageManager(workspace.packageManager),
            scripts,
          };
        } catch {
          return null;
        }
      }),
    );

    return {
      workspaces: results.filter(
        (workspace): workspace is NonNullable<typeof workspace> =>
          workspace !== null,
      ),
    };
  }
}
