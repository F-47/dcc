import type { TAiPermissions } from '@deveye/shared';
import { Injectable } from '@nestjs/common';
import { resolve } from 'node:path';
import { ProjectsService } from '../../projects/projects.service.js';
import { readClaudePermissions } from './claude-permissions.js';
import { readCodexPermissions } from './codex-permissions.js';
import { readOpencodePermissions } from './opencode-permissions.js';

function mergePermissions(parts: TAiPermissions[]): TAiPermissions {
  return {
    settings: parts.flatMap((part) => part.settings),
    rules: parts.flatMap((part) => part.rules),
    hooks: parts.flatMap((part) => part.hooks),
    unreadableFiles: parts.flatMap((part) => part.unreadableFiles),
  };
}

@Injectable()
export class PermissionsService {
  constructor(private readonly projectsService: ProjectsService) {}

  async findForProject(projectId: number): Promise<TAiPermissions> {
    const project = await this.projectsService.findOne(projectId);
    const projectPath = resolve(project.path);

    return mergePermissions(
      await Promise.all([
        readClaudePermissions(projectPath),
        readCodexPermissions(projectPath),
        readOpencodePermissions(projectPath),
      ]),
    );
  }
}
