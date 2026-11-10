import type { TCreateProjectPayload, TUpdateProjectPayload } from '@ddc/shared';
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

  findAll() {
    return this.prisma.project.findMany({
      orderBy: {
        createdAt: 'desc',
      },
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
