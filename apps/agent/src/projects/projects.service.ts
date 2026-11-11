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
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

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

    return this.prisma.project.create({ data });
  }

  async findAll({ limit, offset }: TParsedPaginationQuery) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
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
    });
  }

  async findOne(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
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
    });
  }

  async update(id: number, data: TUpdateProjectPayload) {
    await this.findOne(id);

    if (data.name) {
      const existingProject = await this.prisma.project.findFirst({
        where: {
          name: data.name,
          NOT: { id },
        },
        select: { id: true },
      });

      if (existingProject) {
        throw new ConflictException('A project with this name already exists');
      }
    }

    return this.prisma.project.update({
      where: { id },
      data,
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
}
