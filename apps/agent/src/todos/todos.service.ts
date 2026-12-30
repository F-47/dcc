import type { TCreateTodoPayload } from '@deveye/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class TodosService {
  constructor(private readonly prisma: PrismaService) {}

  async create(projectId: number, data: TCreateTodoPayload) {
    await this.ensureProjectExists(projectId);

    return this.prisma.projectTodo.create({
      data: {
        projectId,
        title: data.title,
        description: data.description ?? null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
      },
    });
  }

  async findAll(projectId: number) {
    await this.ensureProjectExists(projectId);

    return this.prisma.projectTodo.findMany({
      where: { projectId },
      orderBy: [
        { isCompleted: 'asc' },
        { completedAt: 'desc' },
        { order: 'asc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async findOne(projectId: number, todoId: number) {
    const todo = await this.prisma.projectTodo.findFirst({
      where: {
        id: todoId,
        projectId,
      },
    });

    if (!todo) {
      throw new NotFoundException(
        `TODO with ID ${todoId} not found in project ${projectId}`,
      );
    }

    return todo;
  }

  private async ensureProjectExists(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${projectId} not found`);
    }
  }
}
