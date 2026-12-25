import { ArrowLeft, Bot, CopyPlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AI_TOOL_NAMES, type TSubagentEffortChange } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import SkillText from "@/features/ai/skills/skill-text";
import SubagentCopyDialog from "@/features/ai/subagents/subagent-copy-dialog";
import SubagentEffortField from "@/features/ai/subagents/subagent-effort-field";
import { missingToolsOf } from "@/features/ai/subagents/subagent-missing-tools";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import { useGetSubagent, useGetSubagentModels, useRemoveSubagent, useSetSubagentEffort } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";

function SubagentPage() {
  const { projectId, subagentId = "" } = useParams<{ projectId: string; subagentId: string }>();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [copying, setCopying] = useState(false);
  const subagentQuery = useGetSubagent(subagentId, projectId);
  const modelsQuery = useGetSubagentModels();
  const effortMutation = useSetSubagentEffort(subagentId, projectId);
  const removeMutation = useRemoveSubagent(projectId);
  const backUrl = projectId ? `/projects/${projectId}/ai/subagents` : "/ai/subagents";

  if (subagentQuery.isPending) {
    return (
      <main className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </main>
    );
  }

  if (subagentQuery.isError) {
    return (
      <SectionError
        error={subagentQuery.error}
        fallback="Couldn't read this subagent"
        onRetry={() => subagentQuery.refetch()}
      />
    );
  }

  const agent = subagentQuery.data;
  const missingTools = missingToolsOf(agent);

  const saveEffort = (change: TSubagentEffortChange) =>
    effortMutation.mutate(change, {
      onError: (error) =>
        toast.add({
          title: "Couldn't change the effort",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  const remove = () =>
    removeMutation.mutate(agent.id, {
      onSuccess: () => {
        toast.add({
          title: `Deleted ${agent.name}`,
          description: "Its files moved to .dcc-trash folders.",
          type: "success",
        });
        navigate(backUrl);
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't delete this subagent",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <main className="space-y-4">
      <Button variant="outline" nativeButton={false} render={<Link to={backUrl} />}>
        <ArrowLeft className="size-4" />
        {projectId ? "Project subagents" : "Subagents"}
      </Button>
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end">
        <PageIntro
          icon={Bot}
          category={projectId ? "Project subagent" : "Global subagent"}
          title={agent.name}
          description={agent.description ?? "No description."}
        />
        <div className="flex shrink-0 flex-wrap gap-2">
          {missingTools.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setCopying(true)}>
              <CopyPlus className="size-4" />
              Add to another tool
            </Button>
          )}
          <Button variant="outline" size="sm" className="text-destructive" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" />
            Delete subagent
          </Button>
        </div>
      </div>

      <SubagentCopyDialog agent={agent} projectId={projectId} isOpen={copying} onClose={() => setCopying(false)} />

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="bg-card min-w-0 rounded-xl border lg:order-first">
          <h2 className="border-b px-4 py-2 font-mono text-xs">Instructions</h2>
          <SkillText text={agent.instructions} />
        </section>
        <aside className="bg-card order-first space-y-3 rounded-xl border p-4 lg:order-last">
          <h2 className="text-sm font-medium">Files</h2>
          <ul className="space-y-3">
            {agent.files.map((file) => (
              <li key={file.path} className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <AiToolIcon tool={file.tool} />
                  {AI_TOOL_NAMES[file.tool]}
                </div>
                <p className="text-muted-foreground text-xs">Model: {file.model ?? "same as the main agent"}</p>
                <p className="text-muted-foreground font-mono text-xs break-all">{file.path}</p>
                <SubagentEffortField
                  id={`effort-${file.path}`}
                  tool={file.tool}
                  models={modelsQuery.data?.[file.tool]}
                  model={file.model}
                  value={file.effort}
                  onChange={(effort) => saveEffort({ tool: file.tool, effort })}
                  disabled={effortMutation.isPending}
                />
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <ConfirmRemoveDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${agent.name}?`}
        body="Your AI tools stop seeing it. Each file moves to a .dcc-trash folder next to its agents folder, so you can restore it by hand."
        confirmLabel="Delete"
        pending={removeMutation.isPending}
        onConfirm={remove}
      />
    </main>
  );
}

export default SubagentPage;
