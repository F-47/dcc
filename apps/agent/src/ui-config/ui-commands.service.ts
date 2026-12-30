import type {
  TRunUiCommand,
  TRunUiCommandReply,
  TShownUiCommand,
  TUiCommand,
} from '@deveye/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { z } from 'zod';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { UiConfigService } from './ui-config.service.js';

const KEY = 'approvedUiCommands';

const approvalsSchema = z.array(z.string());

@Injectable()
export class UiCommandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly terminals: AgentTerminalsService,
    private readonly uiConfig: UiConfigService,
  ) {}

  async run(
    commandId: string,
    { projectId, approve, ...shown }: TRunUiCommand,
  ): Promise<TRunUiCommandReply> {
    const { commands = [] } = this.uiConfig.state$.value.config;
    const command = commands.find(({ id }) => id === commandId);

    const current = commands.map(approvalOf);
    const approving = approve.map(approvalOf);

    if (
      !command ||
      approvalOf(command) !== approvalOf(shown) ||
      !approving.every((approval) => current.includes(approval))
    ) {
      throw new ConflictException(
        'Your buttons changed in ui.json. Check them and try again.',
      );
    }

    const place = await this.findPlace(command, projectId);
    const approvals = [...(await this.findApprovals()), ...approving];

    if (!approvals.includes(approvalOf(command))) {
      return {
        status: 'needs-approval',
        commands: commands.filter((c) => !approvals.includes(approvalOf(c))),
      };
    }
    if (approving.length > 0) {
      await this.saveApprovals(current.filter((c) => approvals.includes(c)));
    }

    const session = await this.terminals.runCommand(
      command.run,
      place.cwd,
      place.project,
    );
    return { status: 'started', session };
  }

  private async findPlace({ folder }: TUiCommand, projectId: number | null) {
    if (folder) {
      const cwd = resolve(folder.replace(/^~/, () => homedir()));
      const isFolder = await stat(cwd).then(
        (info) => info.isDirectory(),
        () => false,
      );
      if (!isFolder) {
        throw new BadRequestException(`The folder ${folder} doesn't exist.`);
      }
      return { cwd, project: { projectId: null, projectName: null } };
    }

    if (projectId === null) {
      throw new BadRequestException('Open a project to run this command.');
    }
    const { path, name } = await this.projects.findOne(projectId);
    return { cwd: resolve(path), project: { projectId, projectName: name } };
  }

  private async findApprovals(): Promise<string[]> {
    const setting = await this.prisma.setting.findUnique({
      where: { key: KEY },
    });

    try {
      return approvalsSchema.parse(JSON.parse(setting?.value ?? '[]'));
    } catch {
      return [];
    }
  }

  private async saveApprovals(approvals: string[]): Promise<void> {
    const value = JSON.stringify(approvals);

    await this.prisma.setting.upsert({
      where: { key: KEY },
      create: { key: KEY, value },
      update: { value },
    });
  }
}

// Includes the label, so an approved command can't come back under another name.
function approvalOf({ label, run, folder }: TShownUiCommand): string {
  return JSON.stringify([label, run, folder]);
}
