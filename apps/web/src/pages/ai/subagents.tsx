import { Bot, CopyPlus, ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import type { TAiToolId, TSubagent } from "@dcc/shared";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import SubagentCopyDialog from "@/features/ai/subagents/subagent-copy-dialog";
import SubagentCreateDialog from "@/features/ai/subagents/subagent-create-dialog";
import { missingToolsOf } from "@/features/ai/subagents/subagent-missing-tools";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import { useGetSubagents } from "@/services/ai/ai";

const BUILT_IN_DOCS: Record<Exclude<TAiToolId, "claude-code">, string> = {
  opencode: "https://opencode.ai/docs/agents/#built-ins",
  codex: "https://learn.chatgpt.com/docs/agent-configuration/subagents?surface=app#approvals-and-sandbox-controls",
  antigravity: "https://antigravity.google/docs/subagents/#built-in-subagents",
};

function SubagentsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [creating, setCreating] = useState(false);
  const [copying, setCopying] = useState<TSubagent | null>(null);
  const subagentsQuery = useGetSubagents(projectId);
  const custom = subagentsQuery.data?.filter((agent) => !agent.builtIn) ?? [];
  const builtIn = subagentsQuery.data?.filter((agent) => agent.builtIn) ?? [];
  const Root = projectId ? "section" : "main";

  return (
    <Root className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        {projectId ? (
          <div>
            <h2 className="font-semibold">Subagents</h2>
            <p className="text-muted-foreground text-sm">
              Helpers your AI tools can hand a task to, each with its own instructions. These live in this project's
              folders.
            </p>
          </div>
        ) : (
          <PageIntro
            icon={Bot}
            category="AI"
            title="Subagents"
            description="Helpers your AI tools can hand a task to, each with its own instructions. These work in every project."
          />
        )}
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          New subagent
        </Button>
      </div>

      {subagentsQuery.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : subagentsQuery.isError ? (
        <SectionError
          error={subagentsQuery.error}
          fallback="Couldn't read your subagents"
          onRetry={() => subagentsQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          {custom.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="No subagents of your own yet"
              description="Create one and dcc writes it in each tool's own format."
            />
          ) : (
            <ul className="divide-y rounded-xl border">
              {custom.map((agent) => (
                <li key={agent.id} className="hover:bg-muted/50 flex items-center">
                  <Link
                    to={projectId ? `/projects/${projectId}/ai/subagents/${agent.id}` : `/ai/subagents/${agent.id}`}
                    className="min-w-0 flex-1"
                  >
                    <SubagentRow agent={agent} />
                  </Link>
                  {missingToolsOf(agent).length > 0 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="mr-3"
                      aria-label={`Add ${agent.name} to another tool`}
                      title="Add to another tool"
                      onClick={() => setCopying(agent)}
                    >
                      <CopyPlus className="size-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {builtIn.length > 0 && (
            <div className="space-y-2">
              <div>
                <h3 className="text-sm font-medium">Built into your tools</h3>
                <p className="text-muted-foreground text-sm">
                  Ready to use in every project. They live inside each tool.
                </p>
              </div>
              <ul className="divide-y rounded-xl border">
                {builtIn.map((agent) => (
                  <li key={agent.id}>
                    <SubagentRow agent={agent} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <SubagentCreateDialog projectId={projectId} isOpen={creating} onClose={() => setCreating(false)} />
      {copying && <SubagentCopyDialog agent={copying} projectId={projectId} isOpen onClose={() => setCopying(null)} />}
    </Root>
  );
}

function SubagentRow({ agent }: { agent: TSubagent }) {
  const [firstTool] = agent.tools;
  const docsUrl =
    firstTool === "claude-code"
      ? `https://code.claude.com/docs/en/sub-agents#${agent.name.toLowerCase()}`
      : BUILT_IN_DOCS[firstTool];

  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div className="min-w-0 space-y-1">
        <p className="font-medium">{agent.name}</p>
        {agent.description && <p className="text-muted-foreground line-clamp-2 text-sm">{agent.description}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {agent.tools.map((tool) => (
          <AiToolIcon key={tool} tool={tool} />
        ))}
        {agent.builtIn && (
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground hover:text-foreground ml-2 inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline"
          >
            <ExternalLink className="size-3.5" />
            Docs
          </a>
        )}
      </div>
    </div>
  );
}

export default SubagentsPage;
