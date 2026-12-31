import {
  AI_TOOL_IDS,
  type TAiToolId,
  type TSkill,
  type TSkillLink,
  type TSkillSyncPlan,
} from '@deveye/shared';
import { lstat, mkdir, symlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { TSkillFolder } from './skill-folders.js';

function missingTools(skill: TSkill): TAiToolId[] {
  return AI_TOOL_IDS.filter((tool) => !skill.tools.includes(tool));
}

function pickTargetFolders(
  missing: TAiToolId[],
  folders: TSkillFolder[],
): TSkillFolder[] {
  const remaining = new Set(missing);
  const picked: TSkillFolder[] = [];

  while (remaining.size > 0) {
    const best = folders
      .map((folder) => ({
        folder,
        covers: folder.tools.filter((tool) => remaining.has(tool)),
      }))
      .sort((a, b) => b.covers.length - a.covers.length)[0];

    if (!best || best.covers.length === 0) break;

    picked.push(best.folder);
    best.covers.forEach((tool) => remaining.delete(tool));
  }

  return picked;
}

async function exists(path: string): Promise<boolean> {
  return (await lstat(path).catch(() => null)) !== null;
}

export async function planSkillSync(
  skills: TSkill[],
  folders: TSkillFolder[],
): Promise<TSkillSyncPlan> {
  const plan: TSkillSyncPlan = { links: [], conflicts: [] };
  const plannedPaths = new Set<string>();

  for (const skill of skills) {
    if (skill.synced) continue;

    const missing = missingTools(skill);

    for (const folder of pickTargetFolders(missing, folders)) {
      const link: TSkillLink = {
        skillId: skill.id,
        skillName: skill.name,
        tools: folder.tools.filter((tool) => missing.includes(tool)),
        path: join(folder.path, basename(skill.path)),
      };

      const key = link.path.toLowerCase();
      const isTaken = plannedPaths.has(key) || (await exists(link.path));
      plannedPaths.add(key);
      (isTaken ? plan.conflicts : plan.links).push(link);
    }
  }

  return plan;
}

export async function applySkillSync(
  plan: TSkillSyncPlan,
  skills: TSkill[],
): Promise<void> {
  const targets = new Map(skills.map((skill) => [skill.id, skill.path]));

  for (const link of plan.links) {
    const target = targets.get(link.skillId);
    if (!target) continue;

    await mkdir(join(link.path, '..'), { recursive: true });
    // Junctions need no admin rights on Windows, unlike directory symlinks.
    await symlink(
      target,
      link.path,
      process.platform === 'win32' ? 'junction' : 'dir',
    );
  }
}
