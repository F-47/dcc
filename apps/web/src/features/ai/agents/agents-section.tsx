import { Bot, CopyPlus, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { TSubagent } from "@dcc/shared";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetAgents } from "@/services/ai";
import AiToolIcon from "../tools/ai-tool-icon";
import AgentCopyDialog from "./agent-copy-dialog";
import AgentCreateDialog from "./agent-create-dialog";
import { missingToolsOf } from "./agent-missing-tools";

type Props = {
  intro: ReactNode;
  projectId?: string;
};

function agentPageUrl(agentId: string, projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/agents/${agentId}` : `/ai/agents/${agentId}`;
}

function AgentsSection({ intro, projectId }: Props) {
  const [creating, setCreating] = useState(false);
  const agentsQuery = useGetAgents(projectId);

  return (
    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        {intro}
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          New subagent
        </Button>
      </div>

      {agentsQuery.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : agentsQuery.isError ? (
        <SectionError
          error={agentsQuery.error}
          fallback="Couldn't read your subagents"
          onRetry={() => agentsQuery.refetch()}
        />
      ) : (
        <AgentLists agents={agentsQuery.data} projectId={projectId} />
      )}

      <AgentCreateDialog projectId={projectId} isOpen={creating} onClose={() => setCreating(false)} />
    </section>
  );
}

function AgentLists({ agents, projectId }: { agents: TSubagent[]; projectId?: string }) {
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
                <AgentRow agent={agent} />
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
                <AgentRow agent={agent} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {copying && <AgentCopyDialog agent={copying} projectId={projectId} isOpen onClose={() => setCopying(null)} />}
    </div>
  );
}

function AgentRow({ agent }: { agent: TSubagent }) {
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
      </div>
    </div>
  );
}

export default AgentsSection;
