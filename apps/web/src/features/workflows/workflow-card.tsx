import { AlertCircle, Loader2, Pencil, Play, ScrollText, Square, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { TWorkflow, TWorkflowStep, TWorkflowStepRun } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Button } from "@/components/ui/button";
import type { TWorkflowAction } from "@/services/workflows";
import { formatRelativeTime } from "@/utils/date";
import { devServerLogsUrl } from "@/utils/dev-server-url";
import WorkflowStatusBadge from "./workflow-status-badge";

type Props = {
  workflow: TWorkflow;
  pendingAction?: TWorkflowAction["action"];
  onAction: (action: TWorkflowAction["action"]) => void;
};

function WorkflowCard({ workflow, pendingAction, onAction }: Props) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const { run } = workflow;
  const isRunning = run?.status === "RUNNING";
  const canStop = run !== null && run.status !== "STOPPED";
  const isBusy = pendingAction !== undefined;

  return (
    <article className="border-border bg-card rounded-xl border">
      <header className="border-border flex flex-wrap items-center gap-3 border-b px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-semibold">{workflow.name}</h2>
            {run && <WorkflowStatusBadge status={run.status} />}
          </div>
          <p className="text-muted-foreground text-xs">
            {workflow.mode === "SEQUENTIAL" ? "One by one" : "All at once"} · {workflow.steps.length}{" "}
            {workflow.steps.length === 1 ? "row" : "rows"}
            {run && ` · last run ${formatRelativeTime(run.startedAt)}`}
          </p>
        </div>

        <div className="flex gap-2">
          <Button size="sm" disabled={isBusy || isRunning} onClick={() => onAction("run")}>
            {pendingAction === "run" || isRunning ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Play className="size-4" />
            )}
            {isRunning ? "Running..." : "Run"}
          </Button>
          {canStop && (
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => onAction("stop")}>
              {pendingAction === "stop" ? <Loader2 className="size-4 animate-spin" /> : <Square className="size-3.5" />}
              Stop all
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Edit workflow"
            title={isRunning ? undefined : "Edit workflow"}
            disabledReason={isRunning && "Stop the workflow to edit it"}
            nativeButton={false}
            render={<Link to={`/workflows/${workflow.id}`} />}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            aria-label="Delete workflow"
            disabled={isBusy}
            onClick={() => setIsConfirmingDelete(true)}
          >
            {pendingAction === "delete" ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          </Button>
        </div>
      </header>

      <ol className="divide-border divide-y">
        {workflow.steps.map((step, index) => (
          <StepRow
            key={step.id}
            index={index}
            step={step}
            stepRun={run?.steps.find((item) => item.stepId === step.id)}
          />
        ))}
      </ol>

      <ConfirmRemoveDialog
        open={isConfirmingDelete}
        onOpenChange={setIsConfirmingDelete}
        title="Delete workflow?"
        body={`"${workflow.name}" will be deleted. Anything it started and is still running will be stopped.`}
        confirmLabel="Delete workflow"
        onConfirm={() => {
          setIsConfirmingDelete(false);
          onAction("delete");
        }}
      />
    </article>
  );
}

type StepRowProps = {
  index: number;
  step: TWorkflowStep;
  stepRun?: TWorkflowStepRun;
};

function StepRow({ index, step, stepRun }: StepRowProps) {
  const what = step.script ?? step.command;
  const where =
    step.projectId === null
      ? (step.cwd ?? "home folder")
      : `${step.projectName}${step.workspacePath && step.workspacePath !== "." ? ` › ${step.workspacePath}` : ""}`;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
      <span className="text-muted-foreground w-5 text-sm tabular-nums">{index + 1}.</span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">
          <span className={step.script ? "font-medium" : "font-mono text-xs"}>{what}</span>
          <span className="text-muted-foreground">
            {" "}
            · {where}
            {step.runIn === "TERMINAL" && " · in a DevEye terminal"}
            {step.runIn === "WINDOW" && " · in a terminal window"}
          </span>
        </p>
        {stepRun?.error && (
          <p className="text-destructive flex items-center gap-1 truncate text-xs" title={stepRun.error}>
            <AlertCircle className="size-3 shrink-0" />
            {stepRun.error}
          </p>
        )}
      </div>

      {stepRun && <WorkflowStatusBadge status={stepRun.status} />}

      {stepRun?.serverId && (
        <Button
          size="sm"
          variant="ghost"
          nativeButton={false}
          render={<Link to={devServerLogsUrl({ id: stepRun.serverId, projectId: step.projectId })} />}
        >
          <ScrollText className="size-4" />
          Logs
        </Button>
      )}
    </li>
  );
}

export default WorkflowCard;
