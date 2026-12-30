import {
  aiToolIdSchema,
  mcpLookOnlySchema,
  type TAiToolId,
  type TMcpLookOnly,
} from '@deveye/shared';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import {
  All,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from '../common/decorators/public.decorator.js';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { McpAccessService } from './mcp-access.service.js';
import { McpToolsService } from './mcp-tools.service.js';

@Controller()
export class McpServerController {
  private readonly handle = toNodeHandler(
    createMcpHandler(async () =>
      this.tools.createServer(await this.access.isLookOnly()),
    ),
  );

  constructor(
    private readonly access: McpAccessService,
    private readonly tools: McpToolsService,
  ) {}

  // AI tools can't pair, and sessions end with the app: the MCP token authenticates them.
  @Public()
  @All('mcp')
  async serve(@Req() request: Request, @Res() response: Response) {
    await this.access.check(request.headers.authorization);
    await this.handle(request, response, request.body);
  }

  @Get('ai/deveye-mcp')
  findAccess() {
    return this.access.find();
  }

  @Put('ai/deveye-mcp')
  turnOn() {
    return this.access.turnOn();
  }

  @Delete('ai/deveye-mcp')
  turnOff() {
    return this.access.turnOff();
  }

  @Put('ai/deveye-mcp/look-only')
  setLookOnly(@ZodBody(mcpLookOnlySchema) { isLookOnly }: TMcpLookOnly) {
    return this.access.setLookOnly(isLookOnly);
  }

  @Put('ai/deveye-mcp/connections/:tool')
  connect(
    @Param('tool', new ZodValidationPipe(aiToolIdSchema)) tool: TAiToolId,
  ) {
    return this.access.connect(tool);
  }

  @Delete('ai/deveye-mcp/connections/:tool')
  disconnect(
    @Param('tool', new ZodValidationPipe(aiToolIdSchema)) tool: TAiToolId,
  ) {
    return this.access.disconnect(tool);
  }
}
