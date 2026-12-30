import {
  AI_TOOL_NAMES,
  savedSummarySchema,
  type TProjectSummaryState,
  type TSavedSummary,
  type TSummaryInProgress,
  type TWriteSummary,
} from '@deveye/shared';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { resolve } from 'node:path';
import { findCommand } from '../ai-tools/installed/installed-ai-tools.js';
import { KNOWN_AI_TOOLS } from '../ai-tools/installed/known-ai-tools.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { SummaryError, writeSummary } from './write-summary.js';

@Injectable()
export class ProjectSummaryService {
  private readonly logger = new Logger(ProjectSummaryService.name);
  private readonly generating = new Map<number, TSummaryInProgress>();
  private readonly errors = new Map<number, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  findInProgress(): TSummaryInProgress[] {
    return [...this.generating.values()];
  }

  async find(projectId: number): Promise<TProjectSummaryState> {
    const saved = await this.prisma.projectSummary.findUnique({
      where: { projectId },
    });

    // A summary saved before the format changed can't be shown, so it counts as not written yet.
    const summary = savedSummarySchema.safeParse(
      JSON.parse(saved?.content ?? 'null'),
    ).data;

    return {
      summary: summary ?? null,
      generatedAt: (summary && saved?.generatedAt.toISOString()) ?? null,
      isGenerating: this.generating.has(projectId),
      error: this.errors.get(projectId) ?? null,
    };
  }

  async generate(
    projectId: number,
    request: TWriteSummary,
  ): Promise<TProjectSummaryState> {
    const project = await this.projectsService.findOne(projectId);
    const known = KNOWN_AI_TOOLS.find(({ id }) => id === request.tool);
    const toolPath = known && (await findCommand(known.command));

    if (!toolPath) {
      throw new BadRequestException(
        `${AI_TOOL_NAMES[request.tool]} isn't installed.`,
      );
    }

    if (!this.generating.has(projectId)) {
      this.generating.set(projectId, { projectId, projectName: project.name });
      this.errors.delete(projectId);
      void this.run(projectId, toolPath, resolve(project.path), request);
    }

    return this.find(projectId);
  }

  private async run(
    projectId: number,
    toolPath: string,
    projectPath: string,
    request: TWriteSummary,
  ): Promise<void> {
    const { tool, model } = request;

    try {
      const written = await writeSummary(request, toolPath, projectPath);
      const content: TSavedSummary = {
        ...written.summary,
        writtenBy: { tool, model },
        usage: written.usage,
      };
      const summary = {
        content: JSON.stringify(content),
        generatedAt: new Date(),
      };
      await this.prisma.projectSummary.upsert({
        where: { projectId },
        create: { projectId, ...summary },
        update: summary,
      });
    } catch (error) {
      this.logger.warn("Couldn't write a project summary", error);
      this.errors.set(
        projectId,
        error instanceof SummaryError
          ? error.message
          : `${AI_TOOL_NAMES[tool]} couldn't write the summary. Check that it's up to date and signed in, then try again.`,
      );
    } finally {
      this.generating.delete(projectId);
    }
  }
}
