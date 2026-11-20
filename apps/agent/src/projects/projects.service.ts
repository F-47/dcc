import {
  parsePackageManager,
  type TCreateProjectPayload,
  type TParsedPaginationQuery,
  type TProjectScripts,
  type TUpdateProjectPayload,
} from '@dcc/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectMetadataService } from './project-metadata/project-metadata.service.js';
import { readPackageJson } from './utils/package-json.utils.js';

const execFileAsync = promisify(execFile);

const FOLDER_PICKER_SCRIPT = `
  Add-Type -AssemblyName System.Windows.Forms

  $owner = New-Object System.Windows.Forms.Form
  $owner.TopMost = $true
  $owner.ShowInTaskbar = $false
  $owner.WindowState = 'Minimized'
  $owner.Show()

  try {
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Select a project folder"
    $dialog.ShowNewFolderButton = $false

    if ($dialog.ShowDialog($owner) -eq "OK") {
      [Console]::Write($dialog.SelectedPath)
    }

    $dialog.Dispose()
  }
  finally {
    $owner.Dispose()
  }
`;

const projectInclude = {
  metadata: true,
  packages: {
    orderBy: {
      path: 'asc',
    },
  },
} satisfies Prisma.ProjectInclude;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectMetadataService: ProjectMetadataService,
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

    const stack =
      data.path && data.path !== existingProject.path
        ? await this.projectMetadataService.detect(data.path)
        : null;

    return this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id },
        data,
      });

      if (stack) {
        await this.projectMetadataService.save(id, stack, tx);
      }

      return tx.project.findUniqueOrThrow({
        where: { id },
        include: projectInclude,
      });
    });
  }

  async remove(id: number) {
    return this.prisma.project.delete({
      where: { id },
    });
  }

  async selectFolder(): Promise<string | null> {
    const { stdout } = await execFileAsync('powershell.exe', [
      '-NoProfile',
      '-STA',
      '-Command',
      FOLDER_PICKER_SCRIPT,
    ]);

    return stdout.trim() || null;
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
