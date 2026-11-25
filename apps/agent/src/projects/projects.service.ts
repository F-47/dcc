import {
  parsePackageManager,
  type TCreateProjectPayload,
  type TParsedPaginationQuery,
  type TProjectScripts,
  type TUpdateProjectPayload,
} from '@dcc/shared';
import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { pickFolder } from 'native-folder-picker';
import { resolve } from 'node:path';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GitConfigService } from '../git/git-config.service.js';
import { ProjectMetadataService } from './project-metadata/project-metadata.service.js';
import { toFolderPickerException } from './folder-picker.errors.js';
import { readPackageJson } from '../common/package-json.js';

const projectInclude = {
  metadata: true,
  packages: {
    orderBy: {
      path: 'asc',
    },
  },
  gitAccount: {
    select: { host: true, username: true },
  },
} satisfies Prisma.ProjectInclude;

const GIT_TRANSACTION = { timeout: 30_000 };

type TManagedProject = {
  id: number;
  path: string;
  gitAccountId: number | null;
};

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projectMetadataService: ProjectMetadataService,
    private readonly gitConfig: GitConfigService,
  ) {}

  async findAll({ limit, offset, search }: TParsedPaginationQuery) {
    const where = search
      ? { OR: [{ name: { contains: search } }, { path: { contains: search } }] }
      : undefined;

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
      items,
      pagination: {
        limit,
        offset,
        total,
        hasMore: offset + items.length < total,
      },
    };
  }

  findRecent(limit = 6) {
    return this.prisma.project.findMany({
      where: {
        lastOpenedAt: { not: null },
      },
      orderBy: [{ lastOpenedAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: projectInclude,
    });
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

  async markAsOpened(id: number) {
    return this.prisma.project.update({
      where: { id },
      data: {
        lastOpenedAt: new Date(),
      },
      include: projectInclude,
    });
  }

  async create(data: TCreateProjectPayload) {
    const stack = await this.projectMetadataService.detect(data.path);

    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          ...data,
          lastOpenedAt: new Date(),
        },
      });

      await this.projectMetadataService.save(project.id, stack, tx);

      return tx.project.findUniqueOrThrow({
        where: { id: project.id },
        include: projectInclude,
      });
    });
  }

  async update(id: number, data: TUpdateProjectPayload) {
    const existingProject = await this.findOne(id);

    const isMoved = Boolean(data.path) && data.path !== existingProject.path;

    const stack =
      isMoved && data.path
        ? await this.projectMetadataService.detect(data.path)
        : null;
    const shouldRestore =
      isMoved && (await this.isOnlyUserOfGitConfig(existingProject));

    return this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id },
        // The account was applied to the old folder, not to the new one.
        data: isMoved ? { ...data, gitAccountId: null } : data,
      });

      if (stack) {
        await this.projectMetadataService.save(id, stack, tx);
      }

      if (shouldRestore) await this.restoreGitConfig(existingProject);

      return tx.project.findUniqueOrThrow({
        where: { id },
        include: projectInclude,
      });
    }, GIT_TRANSACTION);
  }

  async remove(id: number) {
    const project = await this.findOne(id);
    const shouldRestore = await this.isOnlyUserOfGitConfig(project);

    return this.prisma.$transaction(async (tx) => {
      const removed = await tx.project.delete({ where: { id } });

      if (shouldRestore) await this.restoreGitConfig(project);

      return removed;
    }, GIT_TRANSACTION);
  }

  private async isOnlyUserOfGitConfig({
    id,
    path,
    gitAccountId,
  }: TManagedProject): Promise<boolean> {
    if (gitAccountId === null) return false;

    const store = await this.gitConfig.findStore(path);

    if (store === null) return false;

    const others = await this.prisma.project.findMany({
      where: { id: { not: id }, gitAccountId: { not: null } },
      select: { path: true },
    });
    const otherStores = await Promise.all(
      others.map((other) => this.gitConfig.findStore(other.path)),
    );

    return !otherStores.includes(store);
  }

  private async restoreGitConfig({ id, path }: TManagedProject) {
    try {
      await this.gitConfig.restore(path);
    } catch (error) {
      this.logger.error(`Git config of project ${id} was not restored`, error);

      throw new ServiceUnavailableException(
        "The project's previous Git settings could not be put back, so it was kept as it is. Try again.",
        { cause: error },
      );
    }
  }

  async selectFolder(signal: AbortSignal): Promise<string | null> {
    try {
      return await pickFolder({ title: 'Select a project folder', signal });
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
        name: pkg.path,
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
