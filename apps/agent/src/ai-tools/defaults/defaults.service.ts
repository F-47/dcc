import {
  aiChoiceSchema,
  type TAiChoice,
  type TAiDefaults,
  type TAiTask,
} from '@deveye/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class DefaultsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<TAiDefaults> {
    const rows = await this.prisma.aiDefault.findMany();
    const choiceFor = (task: TAiTask): TAiChoice | null => {
      const row = rows.find((candidate) => candidate.task === task);
      return (
        aiChoiceSchema.safeParse({ tool: row?.tool, model: row?.model }).data ??
        null
      );
    };

    return {
      general: choiceFor('general'),
      summary: choiceFor('summary'),
      todos: choiceFor('todos'),
      tests: choiceFor('tests'),
    };
  }

  async set(task: TAiTask, choice: TAiChoice): Promise<TAiDefaults> {
    await this.prisma.aiDefault.upsert({
      where: { task },
      create: { task, ...choice },
      update: choice,
    });

    return this.findAll();
  }

  async clear(task: TAiTask): Promise<TAiDefaults> {
    await this.prisma.aiDefault.deleteMany({ where: { task } });

    return this.findAll();
  }
}
