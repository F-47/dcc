import {
  type TCreateTodoPayload,
  type TSetTodoCompletionPayload,
  type TUpdateTodoPayload,
  createTodoPayloadSchema,
  setTodoCompletionSchema,
  updateTodoPayloadSchema,
} from '@dcc/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { IssueSyncService } from './issue-sync.service.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodosService } from './todos.service.js';

@Controller('projects/:projectId/todos')
export class TodosController {
  constructor(
    private readonly todosService: TodosService,
    private readonly todoIssuesService: TodoIssuesService,
    private readonly issueSyncService: IssueSyncService,
  ) {}

  @Get('issue-target')
  findIssueTarget(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.todoIssuesService.findTarget(projectId);
  }

  @Post('sync-issues')
  syncIssues(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.issueSyncService.sync(projectId);
  }

  @Post()
  create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(createTodoPayloadSchema)
    data: TCreateTodoPayload,
  ) {
    return this.todosService.create(projectId, data);
  }

  @Get()
  findAll(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.todosService.findAll(projectId);
  }

  @Get(':todoId')
  findOne(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
  ) {
    return this.todosService.findOne(projectId, todoId);
  }

  @Patch(':todoId')
  update(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
    @ZodBody(updateTodoPayloadSchema)
    data: TUpdateTodoPayload,
  ) {
    return this.todosService.update(projectId, todoId, data);
  }

  @Post(':todoId/issue')
  createIssue(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
  ) {
    return this.todoIssuesService.createIssue(projectId, todoId);
  }

  @Patch(':todoId/completion')
  complete(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
    @ZodBody(setTodoCompletionSchema)
    data: TSetTodoCompletionPayload,
  ) {
    return this.todosService.setCompletion(projectId, todoId, data.isCompleted);
  }

  @Delete(':todoId')
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
  ) {
    return this.issueSyncService.remove(projectId, todoId);
  }
}
