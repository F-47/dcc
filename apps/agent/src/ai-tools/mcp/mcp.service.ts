import type { TMcpServers } from '@deveye/shared';
import { Injectable } from '@nestjs/common';
import { resolve } from 'node:path';
import { ProjectsService } from '../../projects/projects.service.js';
import { readAntigravityMcp } from './antigravity-mcp.js';
import { readClaudeMcp } from './claude-mcp.js';
import { readCodexMcp } from './codex-mcp.js';
import { readOpencodeMcp } from './opencode-mcp.js';

function mergeMcpServers(parts: TMcpServers[]): TMcpServers {
  return {
    servers: parts
      .flatMap((part) => part.servers)
      .sort(
        (a, b) => a.name.localeCompare(b.name) || a.tool.localeCompare(b.tool),
      ),
    unreadableFiles: parts.flatMap((part) => part.unreadableFiles),
  };
}

@Injectable()
export class McpService {
  constructor(private readonly projectsService: ProjectsService) {}

  async findAll(projectId?: number): Promise<TMcpServers> {
    const projectPath = projectId
      ? resolve((await this.projectsService.findOne(projectId)).path)
      : undefined;

    return mergeMcpServers(
      await Promise.all([
        readClaudeMcp(projectPath),
        readCodexMcp(projectPath),
        readOpencodeMcp(projectPath),
        readAntigravityMcp(projectPath),
      ]),
    );
  }
}
