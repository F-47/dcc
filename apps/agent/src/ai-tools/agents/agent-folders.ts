import type { TAiToolId } from '@dcc/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';

export type TAgentFolder = {
  tool: TAiToolId;
  path: string;
  extension: '.md' | '.toml';
};

function configHome(): string {
  return process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
}

export function globalAgentFolders(): TAgentFolder[] {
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

export function projectAgentFolders(projectPath: string): TAgentFolder[] {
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
  ];
}
