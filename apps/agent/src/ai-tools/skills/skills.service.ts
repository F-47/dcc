import type {
  TProjectAi,
  TRegistryRepo,
  TRegistrySkill,
  TSkill,
  TSkillDetail,
  TSkillInstall,
  TSkillInstallResult,
  TSkillRemoveResult,
  TSkillSyncPlan,
  TSkillUsageReport,
} from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { leadsToNetwork } from '../../common/network-links.js';
import { openPath } from '../../common/open-path.js';
import { ensureInsideRepository } from '../../common/repository-file.js';
import { ProjectsService } from '../../projects/projects.service.js';
import { SkillUsageService } from './skill-usage.service.js';
import {
  globalSkillFolders,
  INSTRUCTION_FILES,
  projectSkillFolders,
  type TSkillFolder,
} from './skill-folders.js';
import { installSkill } from './skills.install.js';
import { checkRegistryRepo, searchSkillRegistry } from './skills.registry.js';
import { trashSkill } from './skills.remove.js';
import { applySkillSync, planSkillSync } from './skills.sync.js';
import {
  scanSkills,
  SKILL_FILE_MAX_BYTES,
  skillFilePath,
} from './skills.scan.js';

@Injectable()
export class SkillsService {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly skillUsage: SkillUsageService,
  ) {}

  globalUsage(fresh: boolean): Promise<TSkillUsageReport> {
    return this.skillUsage.report(fresh);
  }

  async projectUsage(
    projectId: number,
    fresh: boolean,
  ): Promise<TSkillUsageReport> {
    return this.skillUsage.report(fresh, await this.projectPath(projectId));
  }

  findGlobal(): Promise<TSkill[]> {
    return scanSkills(globalSkillFolders(), 'global');
  }

  async findGlobalOne(skillId: string): Promise<TSkillDetail> {
    return this.withContent(findById(await this.findGlobal(), skillId));
  }

  async openFolder(skillId: string, projectId?: number): Promise<void> {
    const { skill } = await this.locate(skillId, projectId);
    await openPath(skill.path);
  }

  async remove(
    skillId: string,
    projectId?: number,
  ): Promise<TSkillRemoveResult> {
    const { skill, folders } = await this.locate(skillId, projectId);
    return { trashedTo: await trashSkill(skill, folders) };
  }

  async syncPlan(projectId?: number): Promise<TSkillSyncPlan> {
    const { skills, folders } = await this.scope(projectId);
    return planSkillSync(skills, folders);
  }

  async sync(projectId?: number, skillId?: string): Promise<TSkillSyncPlan> {
    const { skills, folders } = await this.scope(projectId);
    const chosen = skillId ? [findById(skills, skillId)] : skills;
    const plan = await planSkillSync(chosen, folders);

    if (projectId !== undefined) {
      const projectPath = await this.projectPath(projectId);
      for (const link of plan.links) {
        await ensureInsideRepository(projectPath, link.path);
      }
    }
    await applySkillSync(plan, chosen);

    return plan;
  }

  searchRegistry(query: string): Promise<TRegistrySkill[]> {
    return searchSkillRegistry(query);
  }

  checkRegistryRepo(repo: string): Promise<TRegistryRepo> {
    return checkRegistryRepo(repo);
  }

  async install(
    request: TSkillInstall,
    projectId?: number,
  ): Promise<TSkillInstallResult> {
    const { skills } = await this.scope(projectId);
    const taken = skills.find(
      (skill) => skill.name.toLowerCase() === request.skill.toLowerCase(),
    );

    if (taken) {
      throw new ConflictException(
        `A skill named "${taken.name}" is already installed`,
      );
    }

    return installSkill(
      request,
      projectId === undefined
        ? { global: true }
        : { projectPath: await this.projectPath(projectId) },
    );
  }

  private async scope(
    projectId?: number,
  ): Promise<{ skills: TSkill[]; folders: TSkillFolder[] }> {
    const folders =
      projectId === undefined
        ? globalSkillFolders()
        : projectSkillFolders(await this.projectPath(projectId));
    const skills = await scanSkills(
      folders,
      projectId === undefined ? 'global' : 'project',
    );

    return { skills, folders };
  }

  private async locate(
    skillId: string,
    projectId?: number,
  ): Promise<{ skill: TSkill; folders: TSkillFolder[] }> {
    const { skills, folders } = await this.scope(projectId);
    return { skill: findById(skills, skillId), folders };
  }

  async findForProject(projectId: number): Promise<TProjectAi> {
    const projectPath = await this.projectPath(projectId);
    const present = await Promise.all(
      INSTRUCTION_FILES.map(async (name) => {
        const file = join(projectPath, name);
        if (await leadsToNetwork(file, projectPath)) return [];

        const info = await stat(file).catch(() => null);
        return info?.isFile() ? [name] : [];
      }),
    );

    return {
      instructionFiles: present.flat(),
      skills: await scanSkills(projectSkillFolders(projectPath), 'project'),
    };
  }

  async findProjectOne(
    projectId: number,
    skillId: string,
  ): Promise<TSkillDetail> {
    const { skill } = await this.locate(skillId, projectId);
    return this.withContent(skill);
  }

  private async projectPath(projectId: number): Promise<string> {
    return resolve((await this.projectsService.findOne(projectId)).path);
  }

  private async withContent(skill: TSkill): Promise<TSkillDetail> {
    const file = skillFilePath(skill);
    const info = await stat(file);
    const content =
      info.size <= SKILL_FILE_MAX_BYTES
        ? await readFile(file, 'utf8')
        : `SKILL.md is ${Math.round(info.size / 1024)} KB, too large to show.`;

    return { ...skill, content };
  }
}

function findById(skills: TSkill[], skillId: string): TSkill {
  const skill = skills.find((item) => item.id === skillId);

  if (!skill) throw new NotFoundException('Skill not found');

  return skill;
}
