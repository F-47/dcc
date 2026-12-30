import type { TAiToolId } from '@deveye/shared';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { configHome } from '../config-files/config-home.js';

export type TSkillFolder = {
  path: string;
  tools: TAiToolId[];
  hasSyncedSkills?: boolean;
  projectPath?: string;
};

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
  ].map((folder) => ({ ...folder, projectPath }) as TSkillFolder);
}

export const INSTRUCTION_FILES = ['CLAUDE.md', 'AGENTS.md'];
