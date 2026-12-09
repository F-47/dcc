import { ArrowLeft, Bot, CopyPlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { AI_TOOL_NAMES } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import AgentCopyDialog from "@/features/ai/agents/agent-copy-dialog";
import { missingToolsOf } from "@/features/ai/agents/agent-missing-tools";
import SkillText from "@/features/ai/skills/skill-text";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import { useGetAgent, useRemoveAgent } from "@/services/ai";
import { describeApiError } from "@/services/axios";

function AgentPage() {
  const { projectId, agentId = "" } = useParams<{ projectId: string; agentId: string }>();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [copying, setCopying] = useState(false);
  const agentQuery = useGetAgent(agentId, projectId);
  const removeMutation = useRemoveAgent(projectId);
  const backUrl = projectId ? `/projects/${projectId}/ai/agents` : "/ai/agents";

  if (agentQuery.isPending) {
    return (
      <main className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </main>
    );
  }

  if (agentQuery.isError) {
    return (
      <SectionError
        error={agentQuery.error}
        fallback="Couldn't read this subagent"
        onRetry={() => agentQuery.refetch()}
      />
    );
  }

  const agent = agentQuery.data;
  const missingTools = missingToolsOf(agent);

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
    <main className="space-y-6">
      <Button variant="outline" nativeButton={false} render={<Link to={backUrl} />}>
        <ArrowLeft className="size-4" />
        {projectId ? "Project subagents" : "Subagents"}
      </Button>
      <PageIntro
        icon={Bot}
        category={projectId ? "Project subagent" : "Global subagent"}
        title={agent.name}
        description={agent.description ?? "No description."}
      />

      <div className="flex flex-wrap gap-2">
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

      <AgentCopyDialog agent={agent} projectId={projectId} isOpen={copying} onClose={() => setCopying(false)} />

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="bg-card min-w-0 rounded-xl border lg:order-first">
          <h2 className="border-b px-4 py-2 font-mono text-xs">Instructions</h2>
          <SkillText text={agent.instructions} />
        </section>
        <aside className="bg-card order-first space-y-3 rounded-xl border p-4 lg:order-last">
          <h2 className="text-sm font-medium">Files</h2>
          <ul className="space-y-3">
            {agent.files.map((file) => (
              <li key={file.path} className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <AiToolIcon tool={file.tool} />
                  {AI_TOOL_NAMES[file.tool]}
                </div>
                <p className="text-muted-foreground text-xs">Model: {file.model ?? "same as the main agent"}</p>
                <p className="text-muted-foreground font-mono text-xs break-all">{file.path}</p>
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

export default AgentPage;
