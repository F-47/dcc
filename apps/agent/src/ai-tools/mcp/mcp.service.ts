import type { TMcpServers } from '@dcc/shared';
import { Injectable } from '@nestjs/common';
import { resolve } from 'node:path';
import { ProjectsService } from '../../projects/projects.service.js';
import { readClaudeMcp } from './claude-mcp.js';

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
      ]),
    );
  }
}
