import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { IssueSyncService } from './issue-sync.service.js';
import { TodoTaskService } from './todo-task.service.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodosController } from './todos.controller.js';
import { TodosService } from './todos.service.js';

describe('TodosController', () => {
  let controller: TodosController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TodosController],
      providers: [
        TodosService,
        { provide: PrismaService, useValue: {} },
        { provide: TodoIssuesService, useValue: {} },
        { provide: IssueSyncService, useValue: {} },
        { provide: TodoTaskService, useValue: {} },
      ],
    }).compile();

    controller = module.get<TodosController>(TodosController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
