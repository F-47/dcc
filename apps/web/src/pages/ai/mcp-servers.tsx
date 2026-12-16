import { cn } from "cn";
import { Plug } from "lucide-react";
import { useParams } from "react-router";
import { AI_TOOL_NAMES, type TMcpScope, type TMcpTransport } from "@dcc/shared";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { groupMcpServers, type TMcpSetup } from "@/features/ai/mcp/mcp-server-groups";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import { useGetMcpServers } from "@/services/ai/ai-mcp";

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

function McpServersPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const serversQuery = useGetMcpServers(projectId);
  const Root = projectId ? "section" : "main";

  return (
    <Root className="space-y-4">
      {projectId ? (
        <div>
          <h2 className="font-semibold">MCP servers</h2>
          <p className="text-muted-foreground text-sm">
            Servers that give your AI tools extra abilities in this project only. Env vars and headers show by name
            only.
          </p>
        </div>
      ) : (
        <PageIntro
          icon={Plug}
          category="AI"
          title="MCP servers"
          description="Servers that give your AI tools extra abilities in every project, and which tools have each one. Env vars and headers show by name only."
        />
      )}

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
          {serversQuery.data.servers.length === 0 ? (
            <EmptyState
              icon={Plug}
              title="No MCP servers"
              description={
                projectId
                  ? "None of your AI tools has a server set up just for this project. Servers for every project are on the AI page."
                  : "None of your AI tools has an MCP server set up yet."
              }
            />
          ) : (
            <ul className="divide-y rounded-xl border">
              {groupMcpServers(serversQuery.data.servers).map((group) => (
                <li key={group.name} className="space-y-2 p-4">
                  <p className="font-medium">{group.name}</p>
                  <ul className="space-y-2">
                    {group.setups.map((setup) => (
                      <McpSetupLine key={setup.configPaths.join()} setup={setup} showScope={Boolean(projectId)} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {!projectId && (
        <p className="text-muted-foreground text-xs">
          claude.ai connectors are the ones Claude Code has ever connected, so one you removed on claude.ai can still
          show here. Servers an app adds to a single session aren't in any config file, so they don't show.
        </p>
      )}
    </Root>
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

export default McpServersPage;
