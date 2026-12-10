import { cn } from "cn";
import { Plug } from "lucide-react";
import type { ReactNode } from "react";
import { AI_TOOL_NAMES, type TMcpScope, type TMcpTransport } from "@dcc/shared";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMcpServers } from "@/services/ai-mcp";
import AiToolIcon from "../tools/ai-tool-icon";
import { groupMcpServers, type TMcpServerGroup, type TMcpSetup } from "./mcp-server-groups";

type Props = {
  intro: ReactNode;
  projectId?: string;
};

const TRANSPORT_LABELS: Record<TMcpTransport, string> = {
  stdio: "Local command",
  http: "HTTP",
  sse: "SSE",
  ws: "WebSocket",
};

const SCOPE_LABELS: Record<TMcpScope, string> = {
  user: "Every project",
  project: "Project file",
  local: "Only you",
  account: "claude.ai account",
};

function McpServersSection({ intro, projectId }: Props) {
  const serversQuery = useGetMcpServers(projectId);

  return (
    <section className="space-y-4">
      {intro}

      {serversQuery.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : serversQuery.isError ? (
        <SectionError
          error={serversQuery.error}
          fallback="Couldn't read your MCP servers"
          onRetry={() => serversQuery.refetch()}
        />
      ) : (
        <>
          {serversQuery.data.unreadableFiles.map((path) => (
            <p key={path} className="text-destructive text-sm">
              Couldn't read <span className="font-mono text-xs">{path}</span>: check it for typos.
            </p>
          ))}
          <McpServerList groups={groupMcpServers(serversQuery.data.servers)} showScope={!!projectId} />
        </>
      )}
    </section>
  );
}

function McpServerList({ groups, showScope }: { groups: TMcpServerGroup[]; showScope: boolean }) {
  if (groups.length === 0) {
    return (
      <EmptyState
        icon={Plug}
        title="No MCP servers"
        description={
          showScope
            ? "None of your AI tools has a server set up just for this project. Servers for every project are on the AI page."
            : "None of your AI tools has an MCP server set up yet."
        }
      />
    );
  }

  return (
    <ul className="divide-y rounded-xl border">
      {groups.map((group) => (
        <li key={group.name} className="space-y-2 p-4">
          <p className="font-medium">{group.name}</p>
          <ul className="space-y-2">
            {group.setups.map((setup) => (
              <McpSetupLine key={setup.configPaths.join()} setup={setup} showScope={showScope} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function McpSetupLine({ setup, showScope }: { setup: TMcpSetup; showScope: boolean }) {
  const { server } = setup;
  const secretNames = [
    server.envNames.length > 0 && `Env: ${server.envNames.join(", ")}`,
    server.headerNames.length > 0 && `Headers: ${server.headerNames.join(", ")}`,
  ].filter(Boolean);

  return (
    <li className={cn("space-y-1", !server.enabled && "opacity-60")} title={setup.configPaths.join("\n")}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {setup.tools.map((tool) => (
          <span key={tool} className="flex items-center gap-1.5">
            <AiToolIcon tool={tool} />
            {AI_TOOL_NAMES[tool]}
          </span>
        ))}
        <Badge variant="outline">{TRANSPORT_LABELS[server.transport]}</Badge>
        {(showScope || server.scope === "account") && <Badge variant="secondary">{SCOPE_LABELS[server.scope]}</Badge>}
        {!server.enabled && <Badge variant="outline">Off</Badge>}
        {server.target && (
          <code className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-xs" title={server.target}>
            {server.target}
          </code>
        )}
      </div>
      {secretNames.length > 0 && (
        <p className="text-muted-foreground line-clamp-1 text-xs" title={secretNames.join("\n")}>
          {secretNames.join(" · ")}
        </p>
      )}
    </li>
  );
}

export default McpServersSection;
