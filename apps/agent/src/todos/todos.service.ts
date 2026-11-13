import { type TCreateTodoPayload, type TUpdateTodoPayload } from '@dcc/shared';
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
        { order: 'asc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async findOne(projectId: number, todoId: number) {
    return this.findTodoOrThrow(projectId, todoId);
  }

  async update(projectId: number, todoId: number, data: TUpdateTodoPayload) {
    await this.findTodoOrThrow(projectId, todoId);

    return this.prisma.projectTodo.update({
      where: { id: todoId },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.dueDate !== undefined && {
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
        }),
      },
    });
  }

  async setCompletion(projectId: number, todoId: number, isCompleted: boolean) {
    await this.findTodoOrThrow(projectId, todoId);

    return this.prisma.projectTodo.update({
      where: { id: todoId },
      data: {
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });
  }

  async remove(projectId: number, todoId: number) {
    await this.findTodoOrThrow(projectId, todoId);

    return this.prisma.projectTodo.delete({
      where: { id: todoId },
    });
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

  private async findTodoOrThrow(projectId: number, todoId: number) {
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
}
