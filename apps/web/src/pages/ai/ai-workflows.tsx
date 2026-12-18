import { ChevronRight, CopyPlus, Pencil, Plus, Trash2, Workflow } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { AI_TOOL_NAMES, AI_WORKFLOW_TOOLS, type TAiWorkflow } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import CopyTextButton from "@/components/copy-text-button";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import AiWorkflowCopyDialog from "@/features/ai/workflows/ai-workflow-copy-dialog";
import AiWorkflowDialog from "@/features/ai/workflows/ai-workflow-dialog";
import { workflowCommand } from "@/features/ai/workflows/workflow-command";
import { useGetAiWorkflows, useRemoveAiWorkflow } from "@/services/ai/ai-workflows";
import { describeApiError } from "@/services/api/axios";

function AiWorkflowsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [creating, setCreating] = useState(false);
  const workflowsQuery = useGetAiWorkflows(projectId);
  const Root = projectId ? "section" : "main";

  return (
    <Root className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        {projectId ? (
          <div>
            <h2 className="font-semibold">AI workflows</h2>
            <p className="text-muted-foreground text-sm">
              Steps handed to subagents in order, for Claude Code, OpenCode or Codex. These live in this project's
              folder.
            </p>
          </div>
        ) : (
          <PageIntro
            icon={Workflow}
            category="AI"
            title="AI workflows"
            description="Steps handed to subagents in order and run with one command, for Claude Code, OpenCode or Codex. These work in every project."
          />
        )}
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          New workflow
        </Button>
      </div>

      {workflowsQuery.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : workflowsQuery.isError ? (
        <SectionError
          error={workflowsQuery.error}
          fallback="Couldn't read your AI workflows"
          onRetry={() => workflowsQuery.refetch()}
        />
      ) : workflowsQuery.data.length === 0 ? (
        <EmptyState
          icon={Workflow}
          title="No AI workflows yet"
          description="Chain subagents into steps, like plan, build and review, and run them with one command."
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {workflowsQuery.data.map((workflow) => (
            <AiWorkflowRow
              key={`${workflow.tool}/${workflow.name}`}
              workflow={workflow}
              all={workflowsQuery.data}
              projectId={projectId}
            />
          ))}
        </ul>
      )}

      <AiWorkflowDialog projectId={projectId} isOpen={creating} onClose={() => setCreating(false)} />
    </Root>
  );
}

type TRowProps = {
  workflow: TAiWorkflow;
  all: TAiWorkflow[];
  projectId?: string;
};

function AiWorkflowRow({ workflow, all, projectId }: TRowProps) {
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [copying, setCopying] = useState(false);
  const removeMutation = useRemoveAiWorkflow(projectId);
  const command = workflowCommand(workflow.tool, workflow.name);
  const toolName = AI_TOOL_NAMES[workflow.tool];
  const missingTools = AI_WORKFLOW_TOOLS.filter(
    (tool) => !all.some((other) => other.name === workflow.name && other.tool === tool),
  );

  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-2">
            <AiToolIcon tool={workflow.tool} />
            <span className="font-mono font-medium">{command}</span>
            <span className="text-muted-foreground text-sm">{toolName}</span>
          </p>
          {workflow.description && <p className="text-muted-foreground text-sm">{workflow.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <CopyTextButton text={`${command} `} copiedTitle="Command copied" />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${command} in ${toolName}`}
            title="Edit"
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-4" />
          </Button>
          {missingTools.length > 0 && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Add ${command} to another tool`}
              title="Add to another tool"
              onClick={() => setCopying(true)}
            >
              <CopyPlus className="size-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${command} from ${toolName}`}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        {workflow.steps.map((step, index) => (
          <li key={index} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="text-muted-foreground size-3.5" aria-hidden />}
            <span className="bg-muted rounded-md px-2 py-0.5" title={step.task}>
              {index + 1}. {step.agent}
            </span>
          </li>
        ))}
      </ol>

      <details>
        <summary className="text-muted-foreground cursor-pointer text-sm">Show each step's task</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          {workflow.steps.map((step, index) => (
            <li key={index}>
              <span className="font-medium">{step.agent}</span>:{" "}
              <span className="whitespace-pre-wrap">{step.task}</span>
            </li>
          ))}
        </ol>
      </details>

      <ConfirmRemoveDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${command} from ${toolName}?`}
        body={`${toolName} loses the command. The file moves to a .dcc-trash folder next to it.`}
        confirmLabel="Delete"
        pending={removeMutation.isPending}
        onConfirm={() =>
          removeMutation.mutate(workflow, {
            onSuccess: () => {
              setConfirming(false);
              toast.add({ title: `Deleted ${command} from ${toolName}`, type: "success" });
            },
            onError: (error) =>
              toast.add({
                title: "Couldn't delete this workflow",
                description: describeApiError(error, "Something went wrong"),
                type: "error",
              }),
          })
        }
      />

      <AiWorkflowDialog workflow={workflow} projectId={projectId} isOpen={editing} onClose={() => setEditing(false)} />

      <AiWorkflowCopyDialog
        workflow={workflow}
        missingTools={missingTools}
        projectId={projectId}
        isOpen={copying}
        onClose={() => setCopying(false)}
      />
    </li>
  );
}

export default AiWorkflowsPage;
