import type { TAiToolId } from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { configHome } from '../config-files/config-home.js';

export type TSubagentFolder = {
  tool: TAiToolId;
  path: string;
  extension: '.md' | '.toml';
  projectPath?: string;
};

export function globalSubagentFolders(): TSubagentFolder[] {
  const home = homedir();

  return [
    {
      tool: 'claude-code',
      path: join(home, '.claude', 'agents'),
      extension: '.md',
    },
    {
      tool: 'opencode',
      path: join(configHome(), 'opencode', 'agents'),
      extension: '.md',
    },
    { tool: 'codex', path: join(home, '.codex', 'agents'), extension: '.toml' },
    {
      tool: 'antigravity',
      path: join(home, '.gemini', 'config', 'agents'),
      extension: '.md',
    },
  ];
}

export function projectSubagentFolders(projectPath: string): TSubagentFolder[] {
  return [
    {
      tool: 'claude-code',
      path: join(projectPath, '.claude', 'agents'),
      extension: '.md',
    },
    {
      tool: 'opencode',
      path: join(projectPath, '.opencode', 'agents'),
      extension: '.md',
    },
    {
      tool: 'codex',
      path: join(projectPath, '.codex', 'agents'),
      extension: '.toml',
    },
    {
      tool: 'antigravity',
      path: join(projectPath, '.agents', 'agents'),
      extension: '.md',
    },
  ].map((folder) => ({ ...folder, projectPath }) as TSubagentFolder);
}
