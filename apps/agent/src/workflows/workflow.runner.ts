import {
  WORKFLOW_STEP_TIMEOUT_MS,
  type TDevServer,
  type TDevServerWorkflow,
  type TWorkflow,
  type TWorkflowRun,
  type TWorkflowStep,
  type TWorkflowStepRun,
} from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  Logger,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { openTerminal } from '../common/terminal.js';
import { DevServersService } from '../dev-servers/dev-servers.service.js';
import { ProjectsService } from '../projects/projects.service.js';

const POLL_INTERVAL_MS = 500;

type TActiveRun = {
  run: TWorkflowRun;
  startedServerIds: string[];
  abort: AbortController;
};

type TStepOutcome = { ok: true } | { ok: false; error: string };

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong';
}

function serverMatch(step: TWorkflowStep) {
  return step.projectId === null
    ? {
        projectId: null,
        workspacePath: resolve(step.cwd ?? homedir()),
        script: null,
        command: step.command,
      }
    : {
        projectId: step.projectId,
        workspacePath: step.workspacePath ?? '.',
        script: step.script,
        command: step.command,
      };
}

@Injectable()
export class WorkflowRunner implements OnApplicationShutdown {
  private readonly logger = new Logger(WorkflowRunner.name);
  private readonly runs = new Map<number, TActiveRun>();

  constructor(
    private readonly devServers: DevServersService,
    private readonly projects: ProjectsService,
    private readonly terminals: AgentTerminalsService,
  ) {}

  onApplicationShutdown(): void {
    for (const active of this.runs.values()) active.abort.abort();
  }

  getRun(workflowId: number): TWorkflowRun | null {
    const active = this.runs.get(workflowId);

    return active ? this.withServerStatus(active.run) : null;
  }

  private withServerStatus(run: TWorkflowRun): TWorkflowRun {
    const steps = run.steps.map((step) => this.currentStep(step));
    const hasNewFailure = steps.some(
      ({ status }, index) =>
        status === 'FAILED' && run.steps[index].status !== 'FAILED',
    );

    return {
      ...run,
      status: run.status === 'DONE' && hasNewFailure ? 'FAILED' : run.status,
      steps,
    };
  }

  private currentStep(step: TWorkflowStepRun): TWorkflowStepRun {
    const isUp = step.status === 'READY' || step.status === 'REUSED';
    const server = isUp && step.serverId && this.findServer(step.serverId);
    if (!server) return { ...step };

    if (server.status === 'CRASHED') {
      return { ...step, status: 'FAILED', error: server.error };
    }

    // Exit code 0 is a command that finished, not a server someone stopped.
    return server.status === 'STOPPED' && server.exitCode !== 0
      ? { ...step, status: 'STOPPED' }
      : { ...step };
  }

  isRunning(workflowId: number): boolean {
    return this.runs.get(workflowId)?.run.status === 'RUNNING';
  }

  forget(workflowId: number): void {
    const active = this.runs.get(workflowId);

    if (!active || this.isRunning(workflowId)) return;
    if (active.startedServerIds.some((id) => this.isServerActive(id))) return;

    this.runs.delete(workflowId);
  }

  start(workflow: TWorkflow): void {
    if (this.isRunning(workflow.id)) {
      throw new ConflictException('This workflow is already running');
    }

    const active: TActiveRun = {
      run: {
        status: 'RUNNING',
        startedAt: new Date().toISOString(),
        finishedAt: null,
        steps: workflow.steps.map((step) => ({
          stepId: step.id,
          status: 'PENDING',
          serverId: null,
          error: null,
        })),
      },
      startedServerIds: [],
      abort: new AbortController(),
    };

    this.runs.set(workflow.id, active);

    this.execute(workflow, active).catch((error: unknown) => {
      this.logger.error(`Workflow ${workflow.id} failed`, error);
      this.finish(active, 'FAILED');
    });
  }

  async stop(workflowId: number): Promise<void> {
    const active = this.runs.get(workflowId);

    if (!active) return;

    active.abort.abort();

    const stillRunning = new Set(
      active.startedServerIds.filter((serverId) =>
        this.isServerActive(serverId),
      ),
    );

    for (const serverId of [...stillRunning].reverse()) {
      await this.devServers.stop(serverId).catch(() => null);
    }

    for (const step of active.run.steps) {
      if (
        step.status === 'PENDING' ||
        step.status === 'STARTING' ||
        (step.status === 'READY' &&
          step.serverId !== null &&
          stillRunning.has(step.serverId))
      ) {
        step.status = 'STOPPED';
      }
    }

    active.run.status = 'STOPPED';
    active.run.finishedAt ??= new Date().toISOString();
  }

  private isServerActive(serverId: string): boolean {
    const status = this.findServer(serverId)?.status;

    return status === 'STARTING' || status === 'RUNNING';
  }

  private findServer(serverId: string): TDevServer | null {
    try {
      return this.devServers.findOne(serverId);
    } catch {
      return null;
    }
  }

  private async execute(workflow: TWorkflow, active: TActiveRun) {
    const tag: TDevServerWorkflow = { id: workflow.id, name: workflow.name };
    const pairs = workflow.steps.map(
      (step, index) => [step, active.run.steps[index]] as const,
    );

    if (workflow.mode === 'PARALLEL') {
      const outcomes = await Promise.all(
        pairs.map(([step, stepRun]) =>
          this.runStep(step, stepRun, active, tag),
        ),
      );

      this.finish(active, outcomes.every(Boolean) ? 'DONE' : 'FAILED');
      return;
    }

    for (const [step, stepRun] of pairs) {
      if (active.abort.signal.aborted) return;

      const ok = await this.runStep(step, stepRun, active, tag);

      if (!ok) {
        for (const later of active.run.steps) {
          if (later.status === 'PENDING') later.status = 'SKIPPED';
        }

        this.finish(active, 'FAILED');
        return;
      }
    }

    this.finish(active, 'DONE');
  }

  private async runStep(
    step: TWorkflowStep,
    stepRun: TWorkflowStepRun,
    active: TActiveRun,
    tag: TDevServerWorkflow,
  ): Promise<boolean> {
    if (step.runIn !== 'BACKGROUND')
      return this.openStepTerminal(step, stepRun);

    const running = this.devServers.findActive(serverMatch(step));

    if (running) {
      stepRun.serverId = running.id;
      stepRun.status = 'REUSED';
      return true;
    }

    stepRun.status = 'STARTING';

    try {
      const server = await this.launch(step, tag);

      stepRun.serverId = server.id;
      active.startedServerIds.push(server.id);

      const outcome = await this.waitUntilReady(server.id, active.abort.signal);

      if (active.abort.signal.aborted) return false;

      stepRun.status = outcome.ok ? 'READY' : 'FAILED';
      stepRun.error = outcome.ok ? null : outcome.error;

      return outcome.ok;
    } catch (error) {
      if (active.abort.signal.aborted) return false;

      stepRun.status = 'FAILED';
      stepRun.error = describeError(error);

      return false;
    }
  }

  private async openStepTerminal(
    step: TWorkflowStep,
    stepRun: TWorkflowStepRun,
  ): Promise<boolean> {
    stepRun.status = 'STARTING';

    try {
      const command = step.command ?? '';
      const project =
        step.projectId === null
          ? null
          : await this.projects.findOne(step.projectId);
      const cwd = project
        ? resolve(project.path, step.workspacePath ?? '.')
        : resolve(step.cwd ?? homedir());

      if (step.runIn === 'WINDOW') {
        await openTerminal(cwd, command);
      } else {
        await this.terminals.runCommand(command, cwd, {
          projectId: project?.id ?? null,
          projectName: project?.name ?? null,
        });
      }
      stepRun.status = 'OPENED';

      return true;
    } catch (error) {
      stepRun.status = 'FAILED';
      stepRun.error = describeError(error);

      return false;
    }
  }

  private launch(
    step: TWorkflowStep,
    tag: TDevServerWorkflow,
  ): Promise<TDevServer> {
    if (step.projectId === null) {
      return this.devServers.startInFolder(
        step.cwd ?? homedir(),
        step.command ?? '',
        tag,
      );
    }

    const workspacePath = step.workspacePath ?? '.';

    return this.devServers.start(
      step.projectId,
      step.script
        ? { workspacePath, script: step.script }
        : { workspacePath, command: step.command ?? '' },
      tag,
    );
  }

  private async waitUntilReady(
    serverId: string,
    signal: AbortSignal,
  ): Promise<TStepOutcome> {
    const deadline = Date.now() + WORKFLOW_STEP_TIMEOUT_MS;

    while (!signal.aborted) {
      const server = this.devServers.findOne(serverId);

      if (server.status === 'CRASHED') {
        return { ok: false, error: server.error ?? 'The process crashed' };
      }

      if (server.status === 'STOPPED') return { ok: true };
      if (server.status === 'RUNNING' && server.url) return { ok: true };

      // Watchers and servers that never print a URL count as ready once they've stayed up this long.
      if (Date.now() >= deadline) {
        return server.status === 'RUNNING'
          ? { ok: true }
          : {
              ok: false,
              error: `Not ready after ${WORKFLOW_STEP_TIMEOUT_MS / 1000} seconds`,
            };
      }

      await sleep(POLL_INTERVAL_MS, undefined, { signal }).catch(() => null);
    }

    return { ok: false, error: 'Stopped' };
  }

  private finish(active: TActiveRun, status: 'DONE' | 'FAILED'): void {
    if (active.run.status !== 'RUNNING') return;

    active.run.status = status;
    active.run.finishedAt = new Date().toISOString();
  }
}
