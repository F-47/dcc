import {
  type TSetTodoCompletionPayload,
  type TCreateTodoPayload,
  type TUpdateTodoPayload,
} from '@dcc/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { TodosService } from './todos.service.js';

@Controller('projects/:projectId/todos')
export class TodosController {
  constructor(private readonly todosService: TodosService) {}

  @Post()
  create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() data: TCreateTodoPayload,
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
    @Body() data: TUpdateTodoPayload,
  ) {
    return this.todosService.update(projectId, todoId, data);
  }

  @Patch(':todoId/completion')
  complete(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
    @Body() body: TSetTodoCompletionPayload,
  ) {
    return this.todosService.setCompletion(projectId, todoId, body.isCompleted);
  }

  @Delete(':todoId')
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('todoId', ParseIntPipe) todoId: number,
  ) {
    return this.todosService.remove(projectId, todoId);
  }
}
