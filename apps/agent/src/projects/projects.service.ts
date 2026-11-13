import type {
  TCreateProjectPayload,
  TPackageManager,
  TParsedPaginationQuery,
  TProjectScripts,
  TUpdateProjectPayload,
} from '@dcc/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectMetadataService } from './project-metadata/project-metadata.service.js';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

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
        include: {
          metadata: true,
          packages: { orderBy: { path: 'asc' } },
        },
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
      include: {
        metadata: true,
        packages: { orderBy: { path: 'asc' } },
      },
    });
  }

  async findOne(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        metadata: true,
        packages: { orderBy: { path: 'asc' } },
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }

  async markAsOpened(id: number) {
    await this.findOne(id);

    return this.prisma.project.update({
      where: { id },
      data: {
        lastOpenedAt: new Date(),
      },
      include: {
        metadata: true,
        packages: { orderBy: { path: 'asc' } },
      },
    });
  }

  async create(data: TCreateProjectPayload) {
    const existingProject = await this.prisma.project.findFirst({
      where: {
        OR: [{ name: data.name }, { path: data.path }],
      },
      select: { name: true, path: true },
    });

    if (existingProject?.name === data.name) {
      throw new ConflictException('A project with this name already exists');
    }

    if (existingProject?.path === data.path) {
      throw new ConflictException('A project with this path already exists');
    }

    const stack = await this.projectMetadataService.detect(data.path);

    return this.prisma.$transaction(async (tx) => {
      const duplicate = await tx.project.findFirst({
        where: {
          OR: [{ name: data.name }, { path: data.path }],
        },
        select: { name: true, path: true },
      });

      if (duplicate?.name === data.name) {
        throw new ConflictException('A project with this name already exists');
      }

      if (duplicate?.path === data.path) {
        throw new ConflictException('A project with this path already exists');
      }

      const project = await tx.project.create({
        data: {
          ...data,
          lastOpenedAt: new Date(),
        },
      });

      await this.projectMetadataService.save(project.id, stack, tx);

      return tx.project.findUniqueOrThrow({
        where: { id: project.id },
        include: {
          metadata: true,
          packages: { orderBy: { path: 'asc' } },
        },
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
      const currentProject = await tx.project.findUnique({
        where: { id },
      });

      if (!currentProject) {
        throw new NotFoundException(`Project with ID ${id} not found`);
      }
      if (data.path && currentProject.path !== existingProject.path) {
        throw new ConflictException(
          'Project path changed. Please retry the update.',
        );
      }

      if (data.name && data.name !== currentProject.name) {
        const duplicate = await tx.project.findFirst({
          where: {
            name: data.name,
            NOT: { id },
          },
          select: { id: true },
        });

        if (duplicate) {
          throw new ConflictException(
            'A project with this name already exists',
          );
        }
      }

      if (data.path && data.path !== currentProject.path) {
        const duplicate = await tx.project.findFirst({
          where: {
            path: data.path,
            NOT: { id },
          },
          select: { id: true },
        });

        if (duplicate) {
          throw new ConflictException(
            'A project with this path already exists',
          );
        }
      }

      await tx.project.update({
        where: { id },
        data,
      });

      if (stack) {
        await this.projectMetadataService.save(id, stack, tx);
      }

      return tx.project.findUniqueOrThrow({
        where: { id },
        include: {
          metadata: true,
          packages: { orderBy: { path: 'asc' } },
        },
      });
    });
  }

  async remove(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return this.prisma.project.delete({ where: { id } });
  }

  selectFolder(): Promise<string | null> {
    return new Promise((resolve, reject) => {
      const script = `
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

      execFile(
        'powershell.exe',
        ['-NoProfile', '-STA', '-Command', script],
        (error, stdout, stderr) => {
          if (error) {
            console.error('[FolderPicker] Error:', error, stderr);
            return reject(error);
          }

          resolve(stdout.trim() || null);
        },
      );
    });
  }

  async findScripts(projectId: number): Promise<TProjectScripts> {
    const project = await this.findOne(projectId);

    const packageManagers = ['npm', 'pnpm', 'yarn', 'bun'] as const;

    const normalizePackageManager = (
      value?: string | null,
    ): TPackageManager | null => {
      if (!value) return null;

      const manager = value.split('@')[0];

      return packageManagers.includes(manager as TPackageManager)
        ? (manager as TPackageManager)
        : null;
    };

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
          const packageJsonPath = resolve(
            project.path,
            workspace.path,
            'package.json',
          );

          const content = await readFile(packageJsonPath, 'utf8');

          const packageJson = JSON.parse(content) as {
            scripts?: Record<string, string>;
            packageManager?: string;
          };

          const scripts = Object.entries(packageJson.scripts ?? {})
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
            packageManager:
              normalizePackageManager(workspace.packageManager) ??
              normalizePackageManager(packageJson.packageManager) ??
              normalizePackageManager(project.metadata?.packageManager),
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
