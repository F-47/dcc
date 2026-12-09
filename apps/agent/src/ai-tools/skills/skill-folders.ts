import type { TAiToolId } from '@dcc/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';

export type TSkillFolder = {
  path: string;
  tools: TAiToolId[];
  hasSyncedSkills?: boolean;
};

function configHome(): string {
  return process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
}

export function globalSkillFolders(): TSkillFolder[] {
  const home = homedir();

  return [
    {
      path: join(home, '.claude', 'skills'),
      tools: ['claude-code', 'opencode'],
      hasSyncedSkills: true,
    },
    { path: join(configHome(), 'opencode', 'skills'), tools: ['opencode'] },
    { path: join(home, '.agents', 'skills'), tools: ['opencode', 'codex'] },
    {
      path: join(home, '.gemini', 'config', 'skills'),
      tools: ['antigravity'],
    },
  ];
}

export function projectSkillFolders(projectPath: string): TSkillFolder[] {
  return [
    {
      path: join(projectPath, '.claude', 'skills'),
      tools: ['claude-code', 'opencode'],
    },
    { path: join(projectPath, '.opencode', 'skills'), tools: ['opencode'] },
    {
      path: join(projectPath, '.agents', 'skills'),
      tools: ['opencode', 'codex', 'antigravity'],
    },
  ];
}

export const INSTRUCTION_FILES = ['CLAUDE.md', 'AGENTS.md'];
