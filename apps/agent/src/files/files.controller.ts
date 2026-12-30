import {
  fileQuerySchema,
  folderQuerySchema,
  type TFileQuery,
  type TFolderQuery,
} from '@deveye/shared';
import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { FilesService } from './files.service.js';

@Controller('projects/:projectId/files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get()
  listFolder(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(folderQuerySchema) query: TFolderQuery,
  ) {
    return this.filesService.listFolder(projectId, query.dir);
  }

  @Get('paths')
  listPaths(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.filesService.listPaths(projectId);
  }

  @Get('content')
  readContent(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(fileQuerySchema) query: TFileQuery,
  ) {
    return this.filesService.readContent(projectId, query.path);
  }

  @Post('open-folder')
  openFolder(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(fileQuerySchema) body: TFileQuery,
  ) {
    return this.filesService.openFolder(projectId, body.path);
  }

  // An SVG from a repository may hold scripts, so it must never run as a page.
  @Get('raw')
  @Header('Content-Security-Policy', "default-src 'none'; sandbox")
  @Header('X-Content-Type-Options', 'nosniff')
  openImage(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(fileQuerySchema) query: TFileQuery,
  ) {
    return this.filesService.openImage(projectId, query.path);
  }
}
