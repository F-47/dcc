import type { TAiWorkflowTool } from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { configHome } from '../config-files/config-home.js';

export type TWorkflowFolder = {
  tool: TAiWorkflowTool;
  path: string;
  layout: 'skill-folder' | 'command-file';
  projectPath?: string;
};

export function workflowFolders(projectPath?: string): TWorkflowFolder[] {
  if (projectPath === undefined) {
    return [
      {
        tool: 'claude-code',
        path: join(homedir(), '.claude', 'skills'),
        layout: 'skill-folder',
      },
      {
        tool: 'opencode',
        path: join(configHome(), 'opencode', 'commands'),
        layout: 'command-file',
      },
      {
        tool: 'codex',
        path: join(homedir(), '.agents', 'skills'),
        layout: 'skill-folder',
      },
    ];
  }

  return [
    {
      tool: 'claude-code',
      path: join(projectPath, '.claude', 'skills'),
      layout: 'skill-folder',
    },
    {
      tool: 'opencode',
      path: join(projectPath, '.opencode', 'commands'),
      layout: 'command-file',
    },
    {
      tool: 'codex',
      path: join(projectPath, '.agents', 'skills'),
      layout: 'skill-folder',
    },
  ].map((folder) => ({ ...folder, projectPath }) as TWorkflowFolder);
}

export function workflowFilePath(
  folder: TWorkflowFolder,
  name: string,
): string {
  return folder.layout === 'skill-folder'
    ? join(folder.path, name, 'SKILL.md')
    : join(folder.path, `${name}.md`);
}
