import {
  type TCreateTodoPayload,
  type TGiveTodosToAi,
  type TRemoveTodoQuery,
  type TSetTodoCompletionPayload,
  type TUpdateTodoPayload,
  createTodoPayloadSchema,
  giveTodosToAiSchema,
  removeTodoQuerySchema,
  setTodoCompletionSchema,
  updateTodoPayloadSchema,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { IssueSyncService } from './issue-sync.service.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodoTaskService } from './todo-task.service.js';
import { TodosService } from './todos.service.js';

@Controller('projects/:projectId/todos')
export class TodosController {
  constructor(
    private readonly todosService: TodosService,
    private readonly todoIssuesService: TodoIssuesService,
    private readonly issueSyncService: IssueSyncService,
    private readonly todoTaskService: TodoTaskService,
  ) {}

  @Get('issue-target')
  findIssueTarget(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.todoIssuesService.findTarget(projectId);
  }

  @Post('sync-issues')
  syncIssues(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.issueSyncService.sync(projectId);
  }

  @Post('give-to-ai')
  giveToAi(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(giveTodosToAiSchema) data: TGiveTodosToAi,
  ) {
    return this.todoTaskService.giveToAi(projectId, data);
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
    return this.issueSyncService.update(projectId, todoId, data);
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
    return this.issueSyncService.update(projectId, todoId, data);
  }

  @Delete(':todoId')
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
    @ZodQuery(removeTodoQuerySchema) { closeIssue }: TRemoveTodoQuery,
  ) {
    return this.issueSyncService.remove(projectId, todoId, closeIssue);
  }
}
