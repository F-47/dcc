import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { McpService } from './mcp.service.js';

@Controller()
export class McpController {
  constructor(private readonly mcpService: McpService) {}

  @Get('ai/mcp-servers')
  findGlobal() {
    return this.mcpService.findAll();
  }

  @Get('projects/:projectId/ai/mcp-servers')
  findProject(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.mcpService.findAll(projectId);
  }
}
