import {
  envFileQuerySchema,
  envValueQuerySchema,
  setEnvValuePayloadSchema,
  type TEnvFileQuery,
  type TEnvValueQuery,
  type TSetEnvValuePayload,
} from '@deveye/shared';
import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import {
  ZodBody,
  ZodQuery,
} from '../common/decorators/zod-validation.decorator.js';
import { EnvFilesService } from './env-files.service.js';

@Controller('projects/:projectId/env-files')
export class EnvFilesController {
  constructor(private readonly envFilesService: EnvFilesService) {}

  @Get()
  list(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.envFilesService.list(projectId);
  }

  @Get('content')
  @Header('Cache-Control', 'no-store')
  readText(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(envFileQuerySchema) { path }: TEnvFileQuery,
  ) {
    return this.envFilesService.readText(projectId, path);
  }

  @Get('value')
  @Header('Cache-Control', 'no-store')
  readValue(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodQuery(envValueQuerySchema) { path, key }: TEnvValueQuery,
  ) {
    return this.envFilesService.readValue(projectId, path, key);
  }

  @Put('value')
  setValue(
    @Param('projectId', ParseIntPipe) projectId: number,
    @ZodBody(setEnvValuePayloadSchema)
    { path, key, value }: TSetEnvValuePayload,
  ) {
    return this.envFilesService.setValue(projectId, path, key, value);
  }
}
