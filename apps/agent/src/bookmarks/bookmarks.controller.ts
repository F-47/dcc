import {
  createBookmarkPayloadSchema,
  recentBookmarksQuerySchema,
  updateBookmarkPayloadSchema,
  type TCreateBookmarkPayload,
  type TRecentBookmarksQuery,
  type TUpdateBookmarkPayload,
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
import { BookmarksService } from './bookmarks.service.js';

@Controller()
export class BookmarksController {
  constructor(private readonly bookmarksService: BookmarksService) {}

  @Get('bookmarks')
  recent(@ZodQuery(recentBookmarksQuerySchema) query: TRecentBookmarksQuery) {
    return this.bookmarksService.recent(query.limit);
  }

  @Get('projects/:projectId/bookmarks')
  findAll(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.bookmarksService.findAll(projectId);
  }

  @Post('projects/:projectId/bookmarks')
  create(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(createBookmarkPayloadSchema) data: TCreateBookmarkPayload,
  ) {
    return this.bookmarksService.create(projectId, data);
  }

  @Patch('projects/:projectId/bookmarks/:bookmarkId')
  update(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('bookmarkId', ParseIntPipe) bookmarkId: number,
    @ZodBody(updateBookmarkPayloadSchema) data: TUpdateBookmarkPayload,
  ) {
    return this.bookmarksService.update(projectId, bookmarkId, data);
  }

  @Delete('projects/:projectId/bookmarks/:bookmarkId')
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('bookmarkId', ParseIntPipe) bookmarkId: number,
  ) {
    return this.bookmarksService.remove(projectId, bookmarkId);
  }
}
