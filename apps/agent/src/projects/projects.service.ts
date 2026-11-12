import type {
  TCreateProjectPayload,
  TParsedPaginationQuery,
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

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectMetadataService: ProjectMetadataService,
  ) {}

  async findAll({ limit, offset }: TParsedPaginationQuery) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        include: {
          metadata: true,
          packages: { orderBy: { path: 'asc' } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: offset,
        take: limit,
      }),
      this.prisma.project.count(),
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
}
