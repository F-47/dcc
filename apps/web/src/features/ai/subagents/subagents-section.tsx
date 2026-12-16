import { Bot, CopyPlus, ExternalLink, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { TAiToolId, TSubagent } from "@dcc/shared";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetSubagents } from "@/services/ai";
import AiToolIcon from "../tools/ai-tool-icon";
import SubagentCopyDialog from "./subagent-copy-dialog";
import SubagentCreateDialog from "./subagent-create-dialog";
import { missingToolsOf } from "./subagent-missing-tools";

const BUILT_IN_DOCS: Record<Exclude<TAiToolId, "claude-code">, string> = {
  opencode: "https://opencode.ai/docs/agents/#built-ins",
  codex: "https://learn.chatgpt.com/docs/agent-configuration/subagents?surface=app#approvals-and-sandbox-controls",
  antigravity: "https://antigravity.google/docs/subagents/#built-in-subagents",
};

function builtInDocsUrl(agent: TSubagent) {
  const tool = agent.tools[0];
  return tool === "claude-code"
    ? `https://code.claude.com/docs/en/sub-agents#${agent.name.toLowerCase()}`
    : BUILT_IN_DOCS[tool];
}

type Props = {
  intro: ReactNode;
  projectId?: string;
};

function agentPageUrl(subagentId: string, projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/subagents/${subagentId}` : `/ai/subagents/${subagentId}`;
}

function SubagentsSection({ intro, projectId }: Props) {
  const [creating, setCreating] = useState(false);
  const subagentsQuery = useGetSubagents(projectId);

  return (
    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        {intro}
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
        <SubagentLists agents={subagentsQuery.data} projectId={projectId} />
      )}

      <SubagentCreateDialog projectId={projectId} isOpen={creating} onClose={() => setCreating(false)} />
    </section>
  );
}

function SubagentLists({ agents, projectId }: { agents: TSubagent[]; projectId?: string }) {
  const [copying, setCopying] = useState<TSubagent | null>(null);
  const custom = agents.filter((agent) => !agent.builtIn);
  const builtIn = agents.filter((agent) => agent.builtIn);

  return (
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
              <Link to={agentPageUrl(agent.id, projectId)} className="min-w-0 flex-1">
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
            <p className="text-muted-foreground text-sm">Ready to use in every project. They live inside each tool.</p>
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

      {copying && <SubagentCopyDialog agent={copying} projectId={projectId} isOpen onClose={() => setCopying(null)} />}
    </div>
  );
}

function SubagentRow({ agent }: { agent: TSubagent }) {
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
            href={builtInDocsUrl(agent)}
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

export default SubagentsSection;
