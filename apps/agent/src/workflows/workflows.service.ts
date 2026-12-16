import {
  type TWorkflow,
  type TWorkflowMode,
  type TWorkflowRunIn,
  type TWorkflowPayload,
  type TWorkflowStepPayload,
} from '@dcc/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { WorkflowRunner } from './workflow.runner.js';

const workflowInclude = {
  steps: {
    orderBy: { order: 'asc' },
    include: { project: { select: { name: true } } },
  },
} as const;

type TStepContent = {
  projectId: number | null;
  workspacePath: string | null;
  script: string | null;
  command: string | null;
  cwd: string | null;
  runIn: string;
};

type TStoredWorkflow = {
  id: number;
  name: string;
  mode: string;
  createdAt: Date;
  updatedAt: Date;
  steps: (TStepContent & {
    id: number;
    project: { name: string } | null;
  })[];
};

function toStepRow(step: TWorkflowStepPayload, order: number) {
  if (step.projectId === null) {
    return {
      order,
      command: step.command,
      cwd: step.cwd,
      runIn: step.runIn,
    };
  }

  return {
    order,
    projectId: step.projectId,
    workspacePath: step.workspacePath,
    ...('script' in step
      ? { script: step.script }
      : { command: step.command, runIn: step.runIn }),
  };
}

function contentKey(step: Partial<TStepContent>): string {
  return JSON.stringify([
    step.projectId ?? null,
    step.workspacePath ?? null,
    step.script ?? null,
    step.command ?? null,
    step.cwd ?? null,
    step.runIn ?? 'BACKGROUND',
  ]);
}

// A run's statuses point at row ids, so an unchanged row keeps its id.
function toStepChanges(
  stored: TStoredWorkflow['steps'],
  steps: TWorkflowStepPayload[],
) {
  const unmatched = [...stored];
  const update: { where: { id: number }; data: { order: number } }[] = [];
  const create: ReturnType<typeof toStepRow>[] = [];

  steps.forEach((step, order) => {
    const row = toStepRow(step, order);
    const index = unmatched.findIndex(
      (item) => contentKey(item) === contentKey(row),
    );

    if (index === -1) {
      create.push(row);
      return;
    }

    const [{ id }] = unmatched.splice(index, 1);
    update.push({ where: { id }, data: { order } });
  });

  return {
    deleteMany: { id: { notIn: update.map(({ where }) => where.id) } },
    update,
    create,
  };
}

@Injectable()
export class WorkflowsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: WorkflowRunner,
  ) {}

  async findAll(): Promise<TWorkflow[]> {
    const workflows = await this.prisma.workflow.findMany({
      include: workflowInclude,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return workflows.map((workflow) => this.toResponse(workflow));
  }

  async findOne(id: number): Promise<TWorkflow> {
    return this.toResponse(await this.findStored(id));
  }

  async create(data: TWorkflowPayload): Promise<TWorkflow> {
    await this.ensureProjectsExist(data.steps);

    const workflow = await this.prisma.workflow.create({
      data: {
        name: data.name,
        mode: data.mode,
        steps: { create: data.steps.map(toStepRow) },
      },
      include: workflowInclude,
    });

    return this.toResponse(workflow);
  }

  async update(id: number, data: TWorkflowPayload): Promise<TWorkflow> {
    const stored = await this.findStored(id);

    if (this.runner.isRunning(id)) {
      throw new ConflictException('Stop the workflow before editing it');
    }

    await this.ensureProjectsExist(data.steps);

    const workflow = await this.prisma.workflow.update({
      where: { id },
      data: {
        name: data.name,
        mode: data.mode,
        steps: toStepChanges(stored.steps, data.steps),
      },
      include: workflowInclude,
    });

    return this.toResponse(workflow);
  }

  async remove(id: number): Promise<void> {
    await this.findStored(id);
    await this.runner.stop(id);
    this.runner.forget(id);
    await this.prisma.workflow.delete({ where: { id } });
  }

  async run(id: number): Promise<TWorkflow> {
    const workflow = this.toResponse(await this.findStored(id));

    if (workflow.steps.length === 0) {
      throw new BadRequestException('This workflow has no rows to run');
    }

    this.runner.start(workflow);

    return { ...workflow, run: this.runner.getRun(id) };
  }

  async stop(id: number): Promise<TWorkflow> {
    await this.findStored(id);
    await this.runner.stop(id);

    return this.findOne(id);
  }

  private async findStored(id: number): Promise<TStoredWorkflow> {
    const workflow = await this.prisma.workflow.findUnique({
      where: { id },
      include: workflowInclude,
    });

    if (!workflow) throw new NotFoundException('Workflow not found');

    return workflow;
  }

  private async ensureProjectsExist(
    steps: TWorkflowStepPayload[],
  ): Promise<void> {
    const ids = [...new Set(steps.flatMap((step) => step.projectId ?? []))];

    const found = await this.prisma.project.count({
      where: { id: { in: ids } },
    });

    if (found !== ids.length) {
      throw new BadRequestException(
        'One of the rows uses a project that no longer exists',
      );
    }
  }

  private toResponse(workflow: TStoredWorkflow): TWorkflow {
    return {
      id: workflow.id,
      name: workflow.name,
      mode: workflow.mode as TWorkflowMode,
      steps: workflow.steps.map((step) => ({
        id: step.id,
        projectId: step.projectId,
        projectName: step.project?.name ?? null,
        workspacePath: step.workspacePath,
        script: step.script,
        command: step.command,
        cwd: step.cwd,
        runIn: step.runIn as TWorkflowRunIn,
      })),
      run: this.runner.getRun(workflow.id),
      createdAt: workflow.createdAt.toISOString(),
      updatedAt: workflow.updatedAt.toISOString(),
    };
  }
}
